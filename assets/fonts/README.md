# Fuentes locales — revisión del 12 de diciembre de 2026

Archivos WOFF2 originales, sin modificar ni generar subconjuntos. Descargados desde los repositorios oficiales y fijados a revisiones concretas. Las licencias SIL OFL 1.1 acompañan a los binarios y se incluyen en la lista pública/Docker.

| Archivo local | Fuente oficial fijada | SHA-256 |
| --- | --- | --- |
| `Inter-Regular.woff2` | [Inter 400](https://raw.githubusercontent.com/rsms/inter/353b61b9f4430d5f420d56605a6e7993e0941470/docs/font-files/Inter-Regular.woff2) | `e06f6b1bc553aaea4e4668023ed0ab0a147129c3107f511bc7d03d361b0ae085` |
| `Inter-SemiBold.woff2` | [Inter 600](https://raw.githubusercontent.com/rsms/inter/353b61b9f4430d5f420d56605a6e7993e0941470/docs/font-files/Inter-SemiBold.woff2) | `5cb7103e4e605989afebc03d989c79201e54b21b5183db33981f70db9178a301` |
| `SpaceGrotesk-Variable.woff2` | [Space Grotesk variable](https://raw.githubusercontent.com/floriankarsten/space-grotesk/03507d024a01282884232081fc6011c09ff4e849/fonts/woff2/SpaceGrotesk%5Bwght%5D.woff2) | `8e085aa438094f11487a836652edd5c054fa6a96f63fc7c282105ee3a4b08c07` |

Licencias originales: [Inter](https://raw.githubusercontent.com/rsms/inter/353b61b9f4430d5f420d56605a6e7993e0941470/LICENSE.txt), conservada en `Inter-OFL.txt`; [Space Grotesk](https://raw.githubusercontent.com/floriankarsten/space-grotesk/03507d024a01282884232081fc6011c09ff4e849/OFL.txt), conservada en `SpaceGrotesk-OFL.txt`.

Uso limitado a la sección Qué es Bifröst: Inter 400/600 para textos y Space Grotesk 600 para títulos. La distribución estática de Space Grotesk inspeccionada no trae 600; se conserva el WOFF2 variable oficial (49.256 bytes), declarado sólo para el peso 600 utilizado. Inter suma 226.080 bytes; los tres WOFF2 suman 275.336 bytes. No hay cursivas ni precargas. Las fuentes se solicitan al mismo origen cuando se necesitan, con `font-display: swap` y alternativas del sistema. El resto del sitio conserva su tipografía anterior.

`README.md` documenta procedencia y hashes; no se sirve públicamente. Los dos archivos OFL sí se distribuyen junto a las fuentes. No se usan Google Fonts ni servicios externos en tiempo de navegación.
