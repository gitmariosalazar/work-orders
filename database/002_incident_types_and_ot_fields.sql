-- ============================================================================
-- EPAA Antonio Ante — Migración 002: Ampliación de Tipos de Incidencia y
-- Soporte de Campos Complementarios para Órdenes de Trabajo (OT)
--
-- Origen: Solicitud de Ing. Lucía Domínguez R. (Atención Ciudadana, 2026-12-01)
-- 100% idempotente y segura para re-ejecución en producción.
-- ============================================================================

BEGIN;

-- 1. Asegurar columna id_tipo_trabajo_default en public.tipo_incidente_medidor
ALTER TABLE public.tipo_incidente_medidor
  ADD COLUMN IF NOT EXISTS id_tipo_trabajo_default INTEGER
  REFERENCES work_orders.tipo_trabajo(id_tipo_trabajo) ON UPDATE CASCADE;

-- 2. Resolver categorías existentes dinámicamente (sin hardcodear IDs frágiles)
--    y garantizar una categoría de respaldo para trabajos en obra pública / varios.
DO $$
DECLARE
  v_cat_medidor        INTEGER;
  v_cat_agua           INTEGER;
  v_cat_alcantarillado INTEGER;
  v_cat_general        INTEGER;
  v_tt_accesorio       INTEGER;
  v_tt_valvula         INTEGER;
  v_tt_alcant_limp     INTEGER;
  v_tt_alcant_rep      INTEGER;
  v_tt_general         INTEGER;
BEGIN
  -- Categoría para medidores / accesorios
  SELECT categoria_incidente_id INTO v_cat_medidor
  FROM public.categoria_incidente_medidor
  WHERE activo = TRUE
    AND (UPPER(codigo) LIKE '%MEDID%' OR UPPER(nombre) LIKE '%MEDID%')
  ORDER BY categoria_incidente_id ASC
  LIMIT 1;

  -- Categoría para red de agua potable / válvulas
  SELECT categoria_incidente_id INTO v_cat_agua
  FROM public.categoria_incidente_medidor
  WHERE activo = TRUE
    AND (UPPER(codigo) LIKE '%AGUA%' OR UPPER(codigo) LIKE '%FUGA%' OR UPPER(nombre) LIKE '%AGUA%' OR UPPER(nombre) LIKE '%RED%')
  ORDER BY categoria_incidente_id ASC
  LIMIT 1;

  -- Categoría para alcantarillado / rejillas / tapas
  SELECT categoria_incidente_id INTO v_cat_alcantarillado
  FROM public.categoria_incidente_medidor
  WHERE activo = TRUE
    AND (UPPER(codigo) LIKE '%ALCANT%' OR UPPER(nombre) LIKE '%ALCANT%')
  ORDER BY categoria_incidente_id ASC
  LIMIT 1;

  -- Categoría para obra pública / trabajos varios (si no existe, se crea)
  SELECT categoria_incidente_id INTO v_cat_general
  FROM public.categoria_incidente_medidor
  WHERE activo = TRUE
    AND (UPPER(codigo) IN ('OBRA_PUBLICA', 'OTROS', 'VARIOS', 'GENERAL')
      OR UPPER(nombre) LIKE '%OTRO%'
      OR UPPER(nombre) LIKE '%VARIO%'
      OR UPPER(nombre) LIKE '%OBRA%')
  ORDER BY categoria_incidente_id ASC
  LIMIT 1;

  IF v_cat_general IS NULL THEN
    INSERT INTO public.categoria_incidente_medidor (codigo, nombre, descripcion, activo)
    VALUES (
      'OBRA_Y_VARIOS',
      'Obra Pública y Trabajos Varios',
      'Requerimientos de obra pública, infraestructura complementaria y trabajos varios.',
      TRUE
    )
    ON CONFLICT DO NOTHING
    RETURNING categoria_incidente_id INTO v_cat_general;

    IF v_cat_general IS NULL THEN
      SELECT categoria_incidente_id INTO v_cat_general
      FROM public.categoria_incidente_medidor
      ORDER BY categoria_incidente_id ASC
      LIMIT 1;
    END IF;
  END IF;

  v_cat_medidor        := COALESCE(v_cat_medidor, v_cat_general);
  v_cat_agua           := COALESCE(v_cat_agua, v_cat_medidor, v_cat_general);
  v_cat_alcantarillado := COALESCE(v_cat_alcantarillado, v_cat_general);

  -- Resolver tipos de trabajo por defecto en work_orders.tipo_trabajo
  SELECT id_tipo_trabajo INTO v_tt_accesorio
  FROM work_orders.tipo_trabajo WHERE id_tipo_trabajo IN (8, 1) ORDER BY id_tipo_trabajo DESC LIMIT 1;

  SELECT id_tipo_trabajo INTO v_tt_valvula
  FROM work_orders.tipo_trabajo WHERE id_tipo_trabajo IN (8, 5, 12) ORDER BY id_tipo_trabajo ASC LIMIT 1;

  SELECT id_tipo_trabajo INTO v_tt_alcant_limp
  FROM work_orders.tipo_trabajo WHERE id_tipo_trabajo IN (9, 10, 12) ORDER BY id_tipo_trabajo ASC LIMIT 1;

  SELECT id_tipo_trabajo INTO v_tt_alcant_rep
  FROM work_orders.tipo_trabajo WHERE id_tipo_trabajo IN (10, 9, 12) ORDER BY id_tipo_trabajo ASC LIMIT 1;

  SELECT id_tipo_trabajo INTO v_tt_general
  FROM work_orders.tipo_trabajo WHERE id_tipo_trabajo = 12 LIMIT 1;

  IF v_tt_general IS NULL THEN
    SELECT id_tipo_trabajo INTO v_tt_general
    FROM work_orders.tipo_trabajo ORDER BY id_tipo_trabajo ASC LIMIT 1;
  END IF;

  v_tt_accesorio   := COALESCE(v_tt_accesorio, v_tt_general);
  v_tt_valvula     := COALESCE(v_tt_valvula, v_tt_general);
  v_tt_alcant_limp := COALESCE(v_tt_alcant_limp, v_tt_general);
  v_tt_alcant_rep  := COALESCE(v_tt_alcant_rep, v_tt_general);

  -- 3. Insertar / reactivar los 7 nuevos tipos de incidencia solicitados
  INSERT INTO public.tipo_incidente_medidor (
    nombre,
    categoria_incidente_id,
    descripcion,
    prioridad_sugerida,
    activo,
    id_tipo_trabajo_default
  )
  VALUES
    (
      'Cambio de accesorio de medidor',
      v_cat_medidor,
      'Reemplazo de accesorios en caja o conexión de medidor de agua potable.',
      'MEDIA',
      TRUE,
      v_tt_accesorio
    ),
    (
      'Instalación de válvula de aire',
      v_cat_agua,
      'Instalación o reposición de válvula ventosa / de aire en red de distribución.',
      'ALTA',
      TRUE,
      v_tt_valvula
    ),
    (
      'Instalación de válvula check',
      v_cat_medidor,
      'Instalación de válvula antirretorno (check) en acometida o línea de servicio.',
      'MEDIA',
      TRUE,
      v_tt_accesorio
    ),
    (
      'Trabajos en obra pública',
      v_cat_general,
      'Intervenciones técnicas coordinadas con trabajos de obra pública municipal o vial.',
      'ALTA',
      TRUE,
      v_tt_general
    ),
    (
      'Mantenimiento de rejillas y sumideros',
      v_cat_alcantarillado,
      'Limpieza, desobstrucción o mantenimiento de rejillas y sumideros de alcantarillado.',
      'MEDIA',
      TRUE,
      v_tt_alcant_limp
    ),
    (
      'Reposición de tapa de alcantarillado',
      v_cat_alcantarillado,
      'Reposición o reparación de tapa de pozo de revisión de alcantarillado.',
      'ALTA',
      TRUE,
      v_tt_alcant_rep
    ),
    (
      'Trabajos varios',
      v_cat_general,
      'Otros trabajos operativos o requerimientos ciudadanos no clasificados en categorías específicas.',
      'MEDIA',
      TRUE,
      v_tt_general
    )
  ON CONFLICT (nombre) DO UPDATE
    SET activo                  = TRUE,
        descripcion             = EXCLUDED.descripcion,
        prioridad_sugerida      = EXCLUDED.prioridad_sugerida,
        id_tipo_trabajo_default = COALESCE(
                                    public.tipo_incidente_medidor.id_tipo_trabajo_default,
                                    EXCLUDED.id_tipo_trabajo_default
                                  ),
        updated_at              = NOW();
END $$;

-- 4. Documentar claves estructuradas de metadata en orden_trabajo para el formato impreso OT
COMMENT ON COLUMN work_orders.orden_trabajo.metadata IS
  'Metadatos JSONB de la OT. Claves operativas para impresión/campo: codigo_incidente, origen_reporte, datos_reportante, telefonos, parroquia, barrio, tipoCalle, callePrincipal, calleSecundaria, referencia, observacion, nombreCliente, cedulaCliente, sectorCuenta.';

COMMIT;
