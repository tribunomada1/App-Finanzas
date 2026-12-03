# Mis Finanzas

App web para registrar ingresos y gastos en segundos desde el iPhone y ver cuánto queda de cada fuente: **Salario**, **Nómada** y **Extras**.

## Qué hace

- **Registrar un gasto:** monto, en qué y de dónde salió (Salario, Nómada o Extras).
- **Registrar un ingreso:** monto y de dónde vino.
- **Resumen del mes:** saldo, ingresos, gastos y, por cada fuente, cuánto entró, cuánto se gastó y cuánto queda.
- **Gastos por concepto**, **mes a mes** y la lista de **movimientos**. Para borrar uno, se toca.
- **Actualizar desde `finanzas.csv`**: lee el archivo que llenan los atajos GASTO e INGRESO del Centro de Control. Cada vez que se carga reemplaza lo importado antes, así que también se reflejan los registros borrados con el atajo BORRAR. Lo registrado dentro de la app se conserva.
- **Descargar respaldo** en CSV, con el mismo formato.
- Funciona **sin internet** y se instala en la pantalla de inicio.

Los datos se guardan **solo en el iPhone** (en el almacenamiento del navegador). No se suben a ningún servidor ni a este repositorio.

## Enlaces directos

- `…/#gasto` abre directo la ventana de nuevo gasto.
- `…/#ingreso` abre directo la ventana de nuevo ingreso.

Sirven para crear botones en el Centro de Control con la app **Atajos**: un atajo con la acción **Abrir URL** apuntando a uno de esos enlaces.

## Formato del CSV

Un movimiento por línea, separado por punto y coma:

```
2026-12-02 13:05;Gasto;7000;almuerzo;Salario
2026-12-02 17:30;Ingreso;1519326;Salario
```

Al importar también se aceptan las fechas como las guarda la app Atajos (`mié, 02 dic. 2026 11:29:51 -0500`).

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La página de la app |
| `styles.css` | Estilos (modo claro y oscuro) |
| `app.js` | Lógica: registrar, resumir, importar y respaldar |
| `sw.js` | Service worker para que abra sin internet |
| `manifest.webmanifest` | Datos para instalarla en la pantalla de inicio |
| `icons/` | Íconos de la app |

Es HTML, CSS y JavaScript sin dependencias ni paso de compilación. Para publicarla basta con activar **GitHub Pages** (rama `main`, carpeta raíz).
