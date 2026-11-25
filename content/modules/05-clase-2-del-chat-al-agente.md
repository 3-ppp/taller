# Clase 2: del chat al agente

**La idea de hoy:** en la Clase 1 el chat te *contestaba*. Hoy un **agente** va a *trabajar* por vos: lee archivos, los modifica y entrega el resultado. Y lo vamos a hacer todos juntos, en un lugar público: un **repositorio** donde cada persona tiene su carpeta y un **mapa en vivo** que late cuando alguien cambia su proyecto.

- El mapa: [lab.puaj.club](https://lab.puaj.club)
- El repositorio: [github.com/3-ppp/lab](https://github.com/3-ppp/lab)

## Para traer hecho a la clase (15 minutos)

### 1. Una cuenta de GitHub (gratis)

GitHub es el lugar donde se guarda y se comparte código. Entrá a [github.com](https://github.com), tocá **Sign up** y creá tu cuenta.

- Elegí un **nombre de usuario en minúsculas** (letras, números y guiones). Va a ser el nombre de tu carpeta.
- Tu usuario es **público**. Si no querés que aparezca tu nombre real, usá un apodo.
- Anotá tu usuario: lo vas a cargar en la primera consigna.

### 2. Un agente, el que puedas

Un **agente de código** es un asistente que trabaja directamente sobre una carpeta de tu compu: lee tus archivos, escribe código, lo prueba y te muestra lo que hizo. Opciones (las condiciones del plan gratuito **cambian seguido**, así que fijate cuál te deja usarlo):

- **Antigravity** (Google): tiene un plan gratuito con tu cuenta de Google. Se instala en la computadora.
- **Codex** (OpenAI): puede estar incluido en el plan gratuito de ChatGPT, con límites. Revisá si te aparece en tu cuenta.
- **Claude Code** (Anthropic): requiere un plan pago. Si ya lo tenés, perfecto.

**¿No pudiste instalar nada, o tu compu no lo permite?** No pasa nada: hay un camino sin instalar nada (el Camino B de abajo), usando el chat que ya usás. Lo importante de hoy es entender cómo trabaja un agente y publicar tu proyecto.

## Qué vamos a hacer

1. **Vemos un agente trabajando** sobre una carpeta, en vivo.
2. **Cada persona le pide al suyo** que arme o mejore su proyecto dentro de su carpeta `estudiantes/<tu-usuario>/`. Puede ser la página de la Clase 1 u otra cosa.
3. **Le sumás datos** a tu proyecto: los guardás en un archivo `datos.json` y tu página los usa (ver la sección de abajo).
4. **Abrís un pull request** (una propuesta de cambio) para sumar tu carpeta al repositorio.
5. **Mirás el mapa:** tu cuadrado aparece, y late cada vez que cambiás algo.
6. **Trabajás sobre el proyecto de otra persona** (segunda parte): elegís un proyecto del mapa, lo leés y le proponés una mejora con otro pull request. Está explicado más abajo.

## Datos: tu proyecto con un archivo .json

En la Clase 1 vimos que casi toda aplicación es **datos más una cara**. Hasta ahora, los datos de tu página estaban escritos *adentro* del código. Hoy los vamos a separar.

Una **base de datos** es, en el fondo, un lugar organizado donde se guardan datos. Puede ser algo enorme y especializado, pero también puede ser una planilla o un simple archivo. Hoy usamos la versión más simple: **un archivo `datos.json`**.

Un `.json` es una lista de **registros**, y cada registro tiene **campos**. Por ejemplo, un catálogo de revistas:

```json
[
  { "id": 1, "titulo": "Billiken", "anio": 1985, "precio": 3500 },
  { "id": 2, "titulo": "Anteojito", "anio": 1991, "precio": 4200 }
]
```

Cada línea es un registro (una revista) y cada dato suyo (titulo, anio, precio) es un campo. Tu página **lee** ese archivo y lo muestra.

### Qué hacer

1. **Elegí:** podés usar la página de la Clase 1 o crear algo nuevo.
2. **Pedile a tu agente que guarde los datos en un `datos.json`** dentro de tu carpeta, en vez de escribirlos en el código. Si ya tenés una página con datos, pedile que los extraiga a ese archivo y que la página los cargue desde ahí.
3. **Pedile que tu página use esos datos** con html, css y js: que los muestre, los busque, los filtre, los ordene o calcule algo (un total, un promedio).
4. Si querés más: que la página permita **agregar o borrar** elementos.

Un pedido de ejemplo:

> Guardá los datos de mi proyecto en un archivo `datos.json` (una lista de registros con un `id` en cada uno) y hacé que mi página los lea con `fetch` y los muestre. Agregale un buscador y un filtro. Después explicame qué es un registro y qué es un campo.

### Lo que tenés que saber

- **Los cambios que hace la página viven en memoria.** Si agregás un elemento desde la página, al recargar desaparece, porque tu proyecto corre aislado y no puede escribir archivos. Para que un dato sea permanente, hay que **editar `datos.json` y subir el cambio** (un nuevo pull request). Eso también es una forma de guardar: cada cambio queda registrado en el historial.
- **Para probar en tu compu**, no abras `index.html` con doble clic, porque así el navegador no deja leer `datos.json`. Pedile a tu agente que levante un servidor local, o mirá el resultado directamente en el lab.
- **Revisá los datos.** Si le pedís al agente que busque o genere datos, pueden estar inventados. Verificá algunos contra la fuente.
- **Más adelante:** un archivo tiene límites. No controla quién escribe, ni que dos personas cambien lo mismo a la vez, ni sirve para mucha información. Para eso existen las bases de datos reales y las APIs, que son el próximo paso.

## Vocabulario nuevo

- **Agente:** un modelo con herramientas que trabaja en ciclo hasta terminar: piensa, actúa, mira el resultado y repite.
- **Repositorio (repo):** una carpeta de proyecto con todo su historial de cambios.
- **Commit:** una "foto" guardada de los cambios, con un mensaje que dice qué se hizo.
- **Fork:** tu copia personal de un repositorio ajeno, donde sí podés escribir.
- **JSON:** un formato de texto para guardar datos ordenados, con registros y campos.
- **Registro y campo:** un registro es un elemento de la lista (una revista); un campo es cada dato suyo (el título, el precio).
- **Base de datos:** un lugar organizado donde se guardan datos; puede ser un archivo, una planilla o un sistema especializado.
- **Pull request (PR):** la propuesta de incorporar los cambios de tu copia al repositorio original.

## Los caminos para participar

### Camino A: con un agente (el recomendado)

1. Abrí tu agente en una **carpeta vacía** de tu compu.
2. Pegale este pedido, cambiando `TU-USUARIO` por tu usuario de GitHub:

   > Quiero participar en el repositorio `3-ppp/lab`. Leé el archivo `AGENTS.md` y seguí sus reglas. Mi usuario de GitHub es `TU-USUARIO`. Hacé un fork, copiá `estudiantes/_plantilla` a `estudiantes/tu-usuario` (en minúsculas), ayudame a armar mi proyecto ahí y abrí un pull request.

3. **Leé lo que hace el agente** y pedile que te explique lo que no entiendas. Es tu proyecto: vos decidís qué es.
4. El agente te va a pedir permiso para ejecutar comandos y para iniciar sesión en GitHub. Solo aceptá lo que entiendas; si dudás, preguntale o levantá la mano.

### Camino B: desde el navegador, sin instalar nada

1. Pedile a tu chat de siempre tu `index.html` (como en la Clase 1).
2. Entrá a [github.com/3-ppp/lab](https://github.com/3-ppp/lab), con tu cuenta iniciada.
3. Tocá **Add file → Create new file**, y en el nombre escribí `estudiantes/tu-usuario/index.html`. Pegá el código.
4. Repetí con `estudiantes/tu-usuario/proyecto.json` (copiá el de la carpeta `_plantilla` y cambiá los textos).
5. GitHub te va a ofrecer crear un **fork** y un **pull request**: aceptá y completá el título.

## Segunda parte: mejorá el proyecto de un compañero

Leer y mejorar código ajeno es parte central de programar. Elegí un proyecto del [mapa](https://lab.puaj.club), pedile a tu agente que lo lea y te explique cómo funciona, y proponé **una mejora concreta** (un filtro, un arreglo, un detalle visual).

1. Hacé el cambio **solo dentro de la carpeta de esa persona** (`estudiantes/<su-usuario>/`), sin tocar la tuya, y abrí un pull request.
2. El robot avisa a la dueña o dueño del proyecto. Cuando recibas un aviso, mirá **Files changed** y, si te gusta, comentá `/aprobar`: se incorpora solo.
3. Si el autor sube cambios nuevos después de que lo viste, hay que volver a aprobar.
4. Si preferís no pedir permiso, copiá el proyecto a tu carpeta y mejoralo ahí.

Para agentes: aclarale que querés colaborar en el proyecto de otra persona, si no, va a intentar tocar solo tu carpeta.

## Reglas del repositorio

- **Tu carpeta es tuya.** Un robot revisa cada pull request. Si solo toca tu carpeta, se incorpora solo en un minuto. Si toca la carpeta de otra persona (una sola), se incorpora cuando esa persona lo aprueba con `/aprobar`. Cualquier otra cosa la rechaza y te explica por qué.
- **Todo es público.** No subas datos personales, contraseñas, claves de API ni fotos de otras personas. Cualquiera puede ver y copiar lo que subas.
- **Tu proyecto corre aislado:** no puede guardar datos entre visitas ni conectarse a un servidor propio. Hacé que funcione todo en memoria.
- **Sin sorpresas:** nada ofensivo ni engañoso.

## Cuidado con los agentes

Un agente **hace cosas de verdad**: crea archivos, ejecuta comandos, sube cambios. Eso lo hace útil y también más riesgoso que un chat.

- Leé lo que va a hacer antes de aprobarlo.
- No le des contraseñas ni claves. Si te pide iniciar sesión, hacelo vos en la pantalla de GitHub, no se la pegues en el chat.
- Si algo salió mal, no es grave: todo queda en un historial y se puede deshacer.
