# Guía de instalación: antes del primer encuentro

Tiempo estimado: **40 a 60 minutos** (Windows tarda más por un reinicio). Hacela con tiempo y con buena conexión.

Al final tenés que poder marcar las 4 casillas de la sección "Chequeo final". Si algo no sale, **no te trabes**: sacale una captura al error y mandámela. Mejor que lo resolvamos antes de clase.

## Qué vas a instalar

| Qué | Para qué |
| --- | --- |
| Una terminal | Dar órdenes a la computadora escribiendo |
| Git | Guardar el historial de tu proyecto |
| OpenCode | El agente de IA que escribe y modifica código por vos |
| Cuentas de GitHub y Vercel | Guardar tu código y publicarlo en internet |

Tu **clave de acceso a modelos de IA** (empieza con `sk-or-`) te la asigno yo y aparece en tu **perfil** de esta app (tu nombre, arriba a la derecha). Si todavía no está, no te preocupes: la vas a necesitar recién en el Paso 5. Es como una contraseña con saldo: **no la compartas ni la subas a ningún lado**.

---

## Paso 1: crear las cuentas (todos los sistemas)

1. **GitHub:** entrá a github.com y creá una cuenta gratuita. Anotá tu nombre de usuario.
2. **Vercel:** entrá a vercel.com, elegí "Sign Up" y registrate **con tu cuenta de GitHub**. Elegí el plan gratuito (Hobby).

Tip: usá un mail al que tengas acceso fácil; te van a llegar códigos de verificación.

---

## Paso 2: preparar la terminal e instalar Git

Elegí tu sistema operativo.

### Windows (con WSL)

OpenCode funciona mejor dentro de WSL, que es un Linux que corre dentro de Windows.

1. Abrí el menú Inicio, escribí **PowerShell**, hacé clic derecho y elegí **Ejecutar como administrador**.
2. Pegá este comando y apretá Enter:

   ```
   wsl --install
   ```

3. Cuando termine, **reiniciá la computadora**.
4. Al volver se abre una ventana de Ubuntu que termina de instalarse. Te va a pedir que elijas un **nombre de usuario** y una **contraseña**. Anotalos. Al escribir la contraseña no se ve nada en pantalla: es normal.
5. Desde ahora, para abrir la terminal: Inicio → escribí **Ubuntu** → Enter.
6. En Ubuntu, instalá lo básico:

   ```
   sudo apt update && sudo apt install -y git curl
   ```

   Te pide la contraseña del paso 4.

Si `wsl --install` da error, puede ser que la virtualización esté desactivada en tu BIOS. Mandame una captura y lo vemos.

### macOS

1. Abrí **Terminal** (buscala con Cmd + Espacio).
2. Pegá:

   ```
   xcode-select --install
   ```

   Aparece una ventana: aceptá e instalá. Eso incluye Git.

### Linux

Abrí la terminal e instalá Git y curl con el gestor de tu distribución. En Ubuntu o Debian:

```
sudo apt update && sudo apt install -y git curl
```

---

## Paso 3: configurar Git

En la terminal (Ubuntu en Windows), con tus datos:

```
git config --global user.name "Tu Nombre"
git config --global user.email "tu-mail@ejemplo.com"
```

Usá el mismo mail de tu cuenta de GitHub.

**Cómo sé que anduvo:** `git --version` muestra un número de versión.

---

## Paso 4: instalar OpenCode

En la terminal:

```
curl -fsSL https://opencode.ai/install | bash
```

Cerrá la terminal y abrila de nuevo. Después:

```
opencode --version
```

**Cómo sé que anduvo:** muestra un número de versión.

Si dice `command not found`, cerrá y abrí la terminal otra vez. Si sigue igual, mandame una captura.

---

## Paso 5: conectar tu clave

1. Creá una carpeta de práctica y entrá:

   ```
   mkdir -p ~/curso && cd ~/curso
   ```

2. Abrí OpenCode:

   ```
   opencode
   ```

3. Escribí `/connect` y apretá Enter. Elegí **OpenRouter** de la lista y pegá tu clave cuando la pida (copiala desde tu perfil con el botón **Copiar**). (En la terminal de Ubuntu se pega con clic derecho o Ctrl + Shift + V.)
4. Escribí `/models` y elegí el modelo que te indico en clase (si no te dije otro, el que ya aparece por defecto).
5. Probá con este mensaje:

   ```
   Creá un archivo hola.txt que diga "Hola, curso de IA"
   ```

   OpenCode te va a pedir permiso antes de crear el archivo. **Leé lo que quiere hacer y aprobalo.**

**Cómo sé que anduvo:** existe el archivo. Salí de OpenCode (Ctrl + C o `/exit`) y escribí `ls`: tiene que aparecer `hola.txt`.

---

## Chequeo final

- [ ] Tengo cuenta de GitHub y puedo entrar.
- [ ] Tengo cuenta de Vercel creada con GitHub.
- [ ] `git --version` y `opencode --version` muestran una versión.
- [ ] OpenCode creó `hola.txt` en mi carpeta `curso`.

Sacale una captura a la terminal con `ls` mostrando `hola.txt` y mandámela. Con eso sé que llegás listo.

---

## Tres reglas de oro

1. **La clave es un secreto.** No la pegues en chats, mails ni archivos de proyecto, y nunca la subas a GitHub. Si se te escapa, avisame y la reemplazo en un minuto.
2. **Leé antes de aprobar.** El agente puede ejecutar comandos en tu computadora. Si no entendés qué va a hacer, preguntale o no lo apruebes.
3. **No le pegues datos de otras personas** ni información confidencial de tu trabajo.

---

## Problemas frecuentes

| Síntoma | Qué probar |
| --- | --- |
| `wsl --install` no hace nada o falla | Confirmá que abriste PowerShell **como administrador** y que Windows está actualizado |
| La contraseña "no se escribe" | Es normal en la terminal; escribila igual y apretá Enter |
| `command not found` | Cerrá y volvé a abrir la terminal |
| `curl: command not found` | Instalá curl con el comando del Paso 2 |
| OpenCode no acepta la clave | Revisá que la copiaste completa, sin espacios al principio ni al final |
