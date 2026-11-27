# Simulador de caja registradora · Royal 410DX

Simulador educativo de turno farmacéutico: práctica guiada, evaluación y caja libre. Incluye ventas, cantidades, anulación, ingresos RA, salidas PO y reportes X/Z.

## Uso

Abre `index.html` junto a la carpeta `assets`, o publica ambos en GitHub Pages. Los estilos, React y los iconos están compilados localmente: no se necesitan CDN, Babel ni una conexión a terceros para iniciar la herramienta. En celular se muestra un teclado táctil con controles grandes y un recibo desplegable. En escritorio se conserva la distribución de la Royal.

Los valores se ingresan en pesos colombianos enteros, sin separadores. Las funciones de la máquina física que no forman parte de la práctica aparecen deshabilitadas. Cada caso permite cerrar una operación y evaluarla. Si falla, «Corregir error» restaura el saldo que había al empezar ese caso.

## Archivos

- `index.html`: entrada del sitio.
- `src/App.jsx`: interfaz y flujo de la simulación.
- `src/scenarios.js`: clientes, pistas y resultados esperados.
- `src/register.js`: validación numérica y cálculos de pago.
- `src/styles.css`: diseño adaptable y controles táctiles.
- `assets/app.js` y `assets/app.css`: archivos generados que utiliza el sitio.
- `tests/`: regresiones de cálculo, turnos y navegadores.

Edita los archivos de `src` y recompila los recursos antes de publicar:

```sh
npm ci
npm run build
npm test
npm start
```

Con el servidor activo en `http://127.0.0.1:4173`, ejecuta en otra terminal:

```sh
npm run test:browser
```

Las pruebas locales usan Google Chrome. En CI se instala Chromium. Se comprueban ocho tamaños de pantalla, los dos turnos completos, reintentos sin alterar el saldo, bloqueo de operaciones duplicadas, pagos insuficientes, reportes X/Z y apertura directa del HTML. Las capturas quedan en `test-results/`.

## Publicación y mantenimiento

Publica el contenido de la rama `main` desde la raíz en GitHub Pages. Mantén `index.html` y `assets/` juntos: reemplazar solo el HTML ya no basta. Incluye en cada actualización los cambios de `src` y el resultado de `npm run build`.

GitHub Actions ejecuta la compilación y las regresiones, y verifica que los recursos publicados coincidan con el código fuente. Las versiones de dependencias están fijadas en `package-lock.json`.
