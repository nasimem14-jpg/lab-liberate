# Liberate AI Testing Lab 3.0 — Vercel

Aplicación Next.js preparada para desplegarse en Vercel. Presenta 50 perfiles especializados y ejecuta 50 análisis LLM independientes con concurrencia limitada a 5 llamadas simultáneas. Cada agente recibe evidencia recopilada desde el HTML público de la página principal.

## Requisitos
- Cuenta de Vercel
- Cuenta y API key de OpenAI con facturación/crédito disponible
- GitHub recomendado para importar el proyecto a Vercel

## Despliegue desde iPad
1. Descarga y descomprime el ZIP en la app Archivos.
2. Sube la carpeta a un repositorio privado de GitHub (puedes hacerlo desde Safari en github.com, creando los archivos o subiendo los archivos del ZIP).
3. Entra en https://vercel.com/ y crea un proyecto nuevo importando ese repositorio.
4. En Settings → Environment Variables, añade:
   - `OPENAI_API_KEY` = tu clave secreta de OpenAI
   - `OPENAI_MODEL` = `gpt-4.1-mini` (opcional; si se omite usa ese modelo)
5. Despliega el proyecto. Vercel detectará Next.js automáticamente.
6. Abre el dominio Vercel desde Safari en tu iPad.

No pongas la API key en el código, en el navegador ni en un archivo público. Añádela únicamente en las variables de entorno privadas de Vercel.

## Qué hace realmente
- 50 agentes LLM con roles diferenciados y prompts separados.
- 50 llamadas de análisis a OpenAI, con máximo 5 simultáneas.
- Recopila HTML público de la URL principal: título, meta descripción, encabezados, enlaces, imágenes, formularios y texto visible.
- Genera puntuaciones por agente, hallazgos y recomendaciones.
- Calcula promedio global y permite descargar el informe JSON.
- Diseño responsive para Safari en iPad y móviles.

## Límites importantes
Esta versión no lanza 50 navegadores independientes ni realiza pruebas interactivas de flujos privados. Los 50 agentes analizan la misma evidencia pública de la página principal desde perspectivas distintas. No se registran, no hacen clic, no envían formularios ni prueban las respuestas reales del chatbot. Para eso haría falta una fase adicional con navegador remoto (por ejemplo Browserless) y cuentas de prueba autorizadas.
La puntuación es una evaluación heurística de IA, no una certificación. Las 50 llamadas pueden consumir saldo de API; revisa los precios y establece límites de gasto en tu proveedor.
El endpoint tiene límites de ejecución del plan de Vercel. Si la función alcanza el límite de tiempo, habrá que pasar el trabajo a una cola/background worker o dividir el análisis en lotes.
Se bloquean algunos hostnames privados/locales, pero este MVP no debe considerarse un proxy de seguridad. Úsalo solo con webs propias o con autorización.
