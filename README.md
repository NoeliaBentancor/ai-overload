# AI OVERLOAD — el ruido que se siente

> La teoría de la información, vivida en el cuerpo.
>
> Cada día, un scraper recoge las noticias de IA del mundo. La página no las
> resume con calma: **te pone adentro del volumen**. Un muro de titulares que
> no para, un medidor de sobrecarga, las palabras que se repiten… y un espejo
> para que veas cómo te sentís frente a todo eso.

Es arte porque no informa: **refleja**. Si te sentís abrumado, cansado o
entusiasmado, la página no finge neutralidad — se tiñe con tu estado y te
devuelve el día de hoy en espejo.

## Cómo funciona

```
09:00 UTC (GitHub Actions)
  scraper/scrape.py ──► Hacker News API + RSS (Hugging Face, MIT TR,
                        The Verge, Ars Technica, TechCrunch, OpenAI)
                      ──► score de sobrecarga + temas + palabras frecuentes
                      ──► data/news.json (+ data/history/YYYY-MM-DD.json)
                      ──► commit automático
  GitHub Pages despliega index.html + assets/ + data/news.json
```

- **Scraper 100% stdlib** (`scraper/scrape.py`): sin API keys, sin dependencias.
  Una fuente caída no frena al resto; si todas fallan, no sobrescribe el último buen scrape.
- **Página estática** (`index.html`, `assets/`): lee `data/news.json`, sin backend
  ni tracking. El estado que elegís en el espejo vive solo en tu navegador.
- **Job diario** (`.github/workflows/scrape.yml`, cron `0 9 * * *`) + despliegue
  (`.github/workflows/pages.yml`).

## Probarlo en local

```bash
python3 scraper/scrape.py        # genera data/news.json (necesita internet)
python3 -m http.server 8000      # abrí http://localhost:8000

pip install pytest               # o: uv sync --extra dev
pytest -q                        # tests del scraper, sin red
```

## Estructura

```
scraper/scrape.py        scraper + scoring de sobrecarga + temas
scraper/sources.json     fuentes configurables
data/news.json           último scrape (generado por el job)
assets/                  CSS + JS de la experiencia
.github/workflows/       scrape diario + Pages
```

## Ideas siguientes

- [ ] Enriquecer el espejo con el mood agregado de visitantes (backend anónimo)
- [ ] Archivo explorable por día: ver cómo cambió la sobrecarga en el mes
- [ ] Score de "ruido repetido": mismas noticias re-vendidas por 6 medios
- [ ] Modo sonoro opcional (ruido blanco que baja con el botón de silencio)

Hecho con la [AI Factory](https://github.com/NoeliaBentancor/ai-factory) local (Ollama) como punto de partida. Licencia: MIT.
