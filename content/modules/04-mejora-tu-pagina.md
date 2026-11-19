# Mejorá tu página

Ya tenés una página publicada. Ahora se trata de **iterarla**: volver sobre algo que ya existe y mejorarlo con pedidos concretos. Así se trabaja de verdad con software: casi nunca sale perfecto a la primera, se mejora de a una cosa por vez.

Elegí **uno o más** de estos desafíos (alcanza con uno) y después volvé a subirla. Al subir de nuevo se reemplaza tu página anterior, y el link se mantiene.

## Antes de empezar

Abrí **el mismo chat** donde la armaste, si todavía lo tenés. Si lo perdiste, abrí uno nuevo y pegale tu `index.html` entero con este pedido:

> `Esta es mi página web. Voy a pedirte mejoras de a una. Respondeme siempre con el archivo completo actualizado, para copiarlo y reemplazar el anterior.`

Hacé **un cambio por vez** y probalo antes de pedir el siguiente.

## Desafío 1: que haga algo al tocarla

Una página con interacción se siente como una aplicación. Algunas ideas:

- Un **buscador o filtro** que muestre solo lo que coincide mientras escribís.
- **Botones de categorías** (por ejemplo todo, comida, bebida) que cambien lo que se ve.
- Un **contador, calculadora o simulador** relacionado con tu tema (total del pedido, cuotas, puntaje).
- **Pestañas o secciones desplegables** para que no sea todo una tira larga.

Pedido de ejemplo: `Agregá arriba de la lista un buscador que filtre los elementos mientras escribo, sin recargar la página.`

## Desafío 2: que se vea bien en el celular

Casi todo el mundo va a abrirla desde el teléfono.

- Abrí tu página en el celular o achicá la ventana del navegador y fijate qué se rompe.
- Pedile al chat: `Revisá que la página se vea bien en pantallas de 360 px de ancho: nada que se corte o se desborde, botones lo bastante grandes para tocar con el dedo, y textos legibles.`
- Probá también el **modo oscuro**: `Agregá soporte para modo oscuro automático según la configuración del dispositivo.`

## Desafío 3: pedile que la revise

Los modelos son buenos como revisores si les decís qué mirar.

> `Revisá esta página como si fueras un revisor exigente. Buscá errores, botones que no hagan nada, textos con faltas, problemas de contraste de color, falta de textos alternativos en imágenes y cosas que se puedan romper. Listalos del más grave al menos grave y después aplicá los arreglos.`

Después **comprobá vos** que lo que dijo que arregló esté arreglado. A veces dice que lo hizo y no lo hizo.

## Desafío 4: hacela más liviana

Cada archivo que subís puede pesar hasta **300 KB**. Las páginas con mapas, muchos datos o imágenes incrustadas llegan fácil a ese límite.

- Pedile: `Reducí el tamaño de este archivo: quitá código repetido y comentarios, no uses imágenes incrustadas en base64 y si podés, usá menos datos de ejemplo.`
- Si tiene muchos datos, pedile que los **resuma** o que cargue solo los más importantes.

## Un detalle técnico que conviene saber

Por seguridad, las páginas que se suben al taller corren aisladas. Eso significa que **no pueden guardar datos en el navegador entre visitas** (lo que se conoce como `localStorage`): si el chat te arma algo que "recuerda" lo que cargaste, funciona en tu compu pero no en la versión publicada. Si necesitás que algo funcione acá, pedile:

> `Que no dependa de localStorage ni de guardar datos: todo tiene que funcionar en memoria mientras la página está abierta.`

Tampoco te conviene depender de formularios que envíen información a algún servidor: acá no hay a dónde enviarla.

## Si algo se rompe

- Volvé al paso anterior: pegale al chat la última versión que funcionaba y pedile el cambio de otra forma.
- Abrí la consola del navegador (tecla `F12`, pestaña "Consola") y copiale al chat los mensajes de error en rojo. Es la forma más rápida de que el chat entienda qué pasa.
- Si después de dos o tres intentos no mejora, **empezá un chat nuevo** con la última versión buena.

## Para cerrar

Fijate en qué cambió entre tu primera versión y la de ahora, y **qué pedidos fueron los que más ayudaron**. Eso es lo que se aprende, y es lo que se lleva a cualquier otro proyecto.
