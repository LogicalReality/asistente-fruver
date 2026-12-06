# Reglas de Proyecto: Asistente de Picking Fruver

## 1. Flujo de Desarrollo y Pruebas en Local (Primero)
- **Pruebas en Servidor Local:** Para validar cambios de interfaz, estilos o lógica, usar el entorno de desarrollo local (`uvicorn app.main:app --reload` o `python desktop.py`). No recurrir a la compilación del binario para pruebas rápidas.
- **Iteración Ágil:** Refinar y corregir en caliente con el servidor local para una respuesta inmediata.

## 2. Política de Compilación del Ejecutable (`build_exe.py`)
- **Nunca Compilar Automáticamente:** NO ejecutar `build_exe.py` tras cada cambio de código.
- **Compilación Solo Bajo Demanda o Consulta:**
  1. Cuando el usuario lo solicite explícitamente (ej. "compila", "genera el exe", "saca la versión").
  2. Cuando el agente considere que los cambios acumulados son suficientes para cerrar un hito, debe **preguntar primero** al usuario si desea incrementar la versión y generar el `.exe`.
- **Verificación de Bloqueos:** Antes de iniciar la compilación aprobada, verificar si `AsistentePicking.exe` (en `release/`) está en ejecución para evitar errores de archivo bloqueado en Windows.

## 3. Higiene de Git y Versionado Semántico
- **Cero Micro-Commits en Iteraciones:** No crear commits por cada ajuste menor de CSS o prueba intermedia.
- **Commits Atómicos al Cerrar Hitos:** Consolidar el trabajo en un único commit convencional limpio al completar una funcionalidad o corrección validada.
- **Versionado Realista:** No incrementar `version.py` durante el desarrollo; solo actualizar la versión al momento de compilar y liberar un hito acordado con el usuario.
