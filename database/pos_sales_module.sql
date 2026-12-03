-- Ventas POS del módulo Impresión 3D. Ejecutar una vez en el SQL Editor de Supabase,
-- después del schema principal. No requiere el servidor Python.
--
-- Cada venta guarda sus ítems como JSON (una sola fila = guardado atómico).
-- Las ventas no se borran: se anulan (status = 'VOIDED') para no perder el control.

CREATE TABLE IF NOT EXISTS public.bapesu_pos_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.bapesu_companies(id) ON DELETE CASCADE,
  sale_number INTEGER NOT NULL,
  client_id UUID REFERENCES public.bapesu_clients(id) ON DELETE SET NULL,
  client_name TEXT,
  items JSONB NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) > 0),
  subtotal NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  shipping_cost NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
  total NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  total_cost NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('EFECTIVO', 'TRANSFERENCIA', 'NEQUI', 'DAVIPLATA', 'TARJETA', 'OTRO')),
  is_shipping BOOLEAN NOT NULL DEFAULT FALSE,
  shipping JSONB,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'VOIDED')),
  sold_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, sale_number),
  CHECK (NOT is_shipping OR jsonb_typeof(shipping) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_bapesu_pos_sales_company_sold
  ON public.bapesu_pos_sales(company_id, sold_at DESC);

-- Consecutivo por empresa (1, 2, 3…). El bloqueo evita números repetidos en ventas simultáneas.
CREATE OR REPLACE FUNCTION public.bapesu_pos_sales_set_number()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('bapesu_pos_sales:' || NEW.company_id::text));
  SELECT COALESCE(MAX(sale_number), 0) + 1 INTO NEW.sale_number
  FROM public.bapesu_pos_sales WHERE company_id = NEW.company_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bapesu_pos_sales_number ON public.bapesu_pos_sales;
CREATE TRIGGER trg_bapesu_pos_sales_number
  BEFORE INSERT ON public.bapesu_pos_sales
  FOR EACH ROW EXECUTE FUNCTION public.bapesu_pos_sales_set_number();

DROP TRIGGER IF EXISTS trg_bapesu_pos_sales_updated_at ON public.bapesu_pos_sales;
CREATE TRIGGER trg_bapesu_pos_sales_updated_at
  BEFORE UPDATE ON public.bapesu_pos_sales
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.bapesu_pos_sales ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bapesu_pos_sales_select ON public.bapesu_pos_sales;
DROP POLICY IF EXISTS bapesu_pos_sales_insert ON public.bapesu_pos_sales;
DROP POLICY IF EXISTS bapesu_pos_sales_update ON public.bapesu_pos_sales;
CREATE POLICY bapesu_pos_sales_select ON public.bapesu_pos_sales FOR SELECT TO authenticated
  USING (company_id = public.current_user_company_id());
CREATE POLICY bapesu_pos_sales_insert ON public.bapesu_pos_sales FOR INSERT TO authenticated
  WITH CHECK (company_id = public.current_user_company_id());
CREATE POLICY bapesu_pos_sales_update ON public.bapesu_pos_sales FOR UPDATE TO authenticated
  USING (company_id = public.current_user_company_id())
  WITH CHECK (company_id = public.current_user_company_id());
-- Sin política DELETE a propósito: las ventas se anulan, no se borran.

-- ── Inventario ────────────────────────────────────────────────────────
-- Los ítems con "product_id" vienen del inventario: al registrar la venta se descuenta
-- su stock (sin bajar de 0, como el resto del módulo) y se deja un movimiento "salida".
-- En cada ítem se guarda "stock_deducted" con lo que realmente se descontó, para que
-- al anular la venta se devuelva exactamente esa cantidad.
CREATE OR REPLACE FUNCTION public.bapesu_pos_sales_apply_stock()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  item JSONB;
  result JSONB := '[]'::jsonb;
  pid UUID;
  qty NUMERIC;
  current_stock NUMERIC;
  deducted NUMERIC;
  code TEXT := 'V-' || lpad(NEW.sale_number::text, 5, '0');
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR item IN SELECT * FROM jsonb_array_elements(NEW.items) LOOP
      pid := NULLIF(item->>'product_id', '')::uuid;
      IF pid IS NOT NULL AND NEW.status = 'COMPLETED' THEN
        qty := COALESCE((item->>'quantity')::numeric, 0);
        SELECT stock_available INTO current_stock FROM public.bapesu_products
          WHERE id = pid AND company_id = NEW.company_id FOR UPDATE;
        IF FOUND THEN
          deducted := LEAST(GREATEST(COALESCE(current_stock, 0), 0), qty);
          UPDATE public.bapesu_products
            SET stock_available = COALESCE(stock_available, 0) - deducted, updated_at = NOW()
            WHERE id = pid;
          IF deducted > 0 THEN
            INSERT INTO public.bapesu_stock_movements (company_id, product_id, type, quantity, notes, created_by)
              VALUES (NEW.company_id, pid, 'salida', -deducted,
                'Venta POS ' || code || CASE WHEN deducted < qty THEN ' (stock insuficiente: se vendieron ' || qty || ')' ELSE '' END,
                auth.uid());
          END IF;
          item := item || jsonb_build_object('stock_deducted', deducted);
        END IF;
      END IF;
      result := result || jsonb_build_array(item);
    END LOOP;
    NEW.items := result;
    RETURN NEW;
  END IF;

  -- UPDATE: solo se permite anular. Los productos de una venta guardada no se editan.
  IF NEW.items IS DISTINCT FROM OLD.items OR NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'Los productos de una venta registrada no se pueden modificar.';
  END IF;
  IF OLD.status = 'VOIDED' AND NEW.status <> 'VOIDED' THEN
    RAISE EXCEPTION 'Una venta anulada no se puede reactivar.';
  END IF;
  IF OLD.status = 'COMPLETED' AND NEW.status = 'VOIDED' THEN
    FOR item IN SELECT * FROM jsonb_array_elements(OLD.items) LOOP
      pid := NULLIF(item->>'product_id', '')::uuid;
      deducted := COALESCE((item->>'stock_deducted')::numeric, 0);
      IF pid IS NOT NULL AND deducted > 0 THEN
        UPDATE public.bapesu_products
          SET stock_available = COALESCE(stock_available, 0) + deducted, updated_at = NOW()
          WHERE id = pid AND company_id = NEW.company_id;
        IF FOUND THEN
          INSERT INTO public.bapesu_stock_movements (company_id, product_id, type, quantity, notes, created_by)
            VALUES (NEW.company_id, pid, 'entrada', deducted, 'Anulación venta POS ' || code, auth.uid());
        END IF;
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

-- Se ejecuta después del trigger de numeración (orden alfabético) para usar el consecutivo.
DROP TRIGGER IF EXISTS trg_bapesu_pos_sales_stock ON public.bapesu_pos_sales;
CREATE TRIGGER trg_bapesu_pos_sales_stock
  BEFORE INSERT OR UPDATE ON public.bapesu_pos_sales
  FOR EACH ROW EXECUTE FUNCTION public.bapesu_pos_sales_apply_stock();

-- ── Facturación electrónica ───────────────────────────────────────────
-- Ventas en las que el cliente pidió factura electrónica. Quedan pendientes (PENDING)
-- hasta que se marcan como enviadas (SENT) desde la pestaña "Facturación electrónica".
-- einvoice_data guarda los datos del adquiriente: tipo y número de documento, nombre,
-- correo, teléfono, dirección y ciudad.
ALTER TABLE public.bapesu_pos_sales ADD COLUMN IF NOT EXISTS requires_einvoice BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.bapesu_pos_sales ADD COLUMN IF NOT EXISTS einvoice_data JSONB;
ALTER TABLE public.bapesu_pos_sales ADD COLUMN IF NOT EXISTS einvoice_status TEXT;
ALTER TABLE public.bapesu_pos_sales ADD COLUMN IF NOT EXISTS einvoice_number TEXT;
ALTER TABLE public.bapesu_pos_sales ADD COLUMN IF NOT EXISTS einvoice_sent_at TIMESTAMPTZ;

ALTER TABLE public.bapesu_pos_sales DROP CONSTRAINT IF EXISTS bapesu_pos_sales_einvoice_check;
ALTER TABLE public.bapesu_pos_sales ADD CONSTRAINT bapesu_pos_sales_einvoice_check CHECK (
  (NOT requires_einvoice AND einvoice_status IS NULL)
  OR (requires_einvoice AND COALESCE(jsonb_typeof(einvoice_data) = 'object', FALSE) AND COALESCE(einvoice_status IN ('PENDING', 'SENT'), FALSE))
);

CREATE INDEX IF NOT EXISTS idx_bapesu_pos_sales_einvoice
  ON public.bapesu_pos_sales(company_id, einvoice_status) WHERE requires_einvoice;
