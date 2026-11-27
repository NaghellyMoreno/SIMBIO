# Operaciones Git en SIMBIO

Los agentes pueden crear commits en las ramas de trabajo autorizadas. Cada agente prepara únicamente los archivos de su encargo, revisa `git diff --cached` y sigue las convenciones de [documentación y commits](doc/REGLA-documentacion-de-cambios.md). Si varios agentes comparten directorio, el coordinador serializa las operaciones sobre el índice y la rama. Los agentes con un worktree propio pueden registrar sus cambios allí.

El coordinador o el agente que designe puede integrar a `main` los tramos autorizados y con las verificaciones aplicables aprobadas. Esta autorización del proyecto cubre las operaciones Git habituales para entregar esos tramos y el push al remoto autorizado del repositorio, respetando las reglas del host. El flujo está en [Agentes para construir SIMBIO](doc/agentes-simbio.md#commits-e-integración-a-main).

Antes de integrar, verifica el remoto, el destino y la revisión probada. Conserva los cambios ajenos y respeta las protecciones de rama. Usa el pull request cuando lo exija el remoto. Evita force push, reescritura del historial compartido y publicación de credenciales. Si faltan permisos, acceso al remoto o pruebas obligatorias, registra el bloqueo y el commit que quedó preparado.
