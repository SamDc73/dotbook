# Measurements: send any data

Sleep, steps, weight, blood sugar, room temperature, pages read: whatever records
it, post it to the server and say what it is. Numbers appear in Trends, beside
your habits, and AI tools can read all of it. Nothing about any device is built in.

You need a device token:

```sh
docker compose exec server bun src/cli.js token add sam --scope device --label "health script"
```

## The short way

Rows that already say what they are:

```sh
curl http://<host>/api/v1/measurements -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{
  "source": "scale",
  "rows": [{ "metric": "weight", "time": "2026-12-21T07:30", "value": 71.4, "unit": "kg" }]
}'
```

## With your own schema

Anything else, as `rows` (JSON objects) or `csv` (the file's text). The schema says
which column is the time, and which columns are metrics:

```json
{
  "source": "my-ring",
  "timezone": "America/Los_Angeles",
  "schema": {
    "time": "End Time",
    "metrics": {
      "steps": "Steps",
      "sleep": { "from": "Time Asleep", "type": "duration", "daily": "sum" },
      "mood": { "from": "Note", "type": "text" }
    }
  },
  "csv": "End Time,Steps,Time Asleep,Note\n2026-12-21 07:10,8042,7h 12m,calm\n"
}
```

| Field | What |
|---|---|
| `source` | who recorded it. Part of the identity: two sources of one metric stay apart |
| `timezone` | the zone of dates and of times that carry none. Default: the server's |
| `schema.time` | the column with the date or time. For sleep, use when it ended: a night belongs to its morning |
| `schema.timeFormat` | only for unusual ones: `dd/MM/yyyy HH:mm` ([date-fns tokens](https://date-fns.org/docs/format)). `2026-12-21`, `2026-12-21 07:10`, ISO with a zone and epochs are read without it |
| `schema.metrics` | your name for it → their column, or the options below |

| Option | Values |
|---|---|
| `from` | their column |
| `unit` | shown beside the name |
| `type` | `auto` (default: a number if it is one, else text; `1,234` and `97%` are numbers), `number`, `duration` (`7h 30m`, `7:30` → minutes), `text` |
| `daily` | how a day of many readings becomes one: `avg` (default), `sum`, `min`, `max`, `last` |

In the short way, `unit`, `type` and `daily` go on the row.

The answer is `{ added, updated, unchanged, skipped }`; `skipped` counts empty or
unreadable values. A metric, source and moment are one measurement: sending a file
again adds nothing, and a changed value replaces the old. At most 5,000 values a request.

## Reading and removing

```
GET    /api/v1/measurements?from=2026-12-01&to=2026-12-21&metric=weight
DELETE /api/v1/measurements?source=my-ring             everything it sent
DELETE /api/v1/measurements?source=my-ring&metric=mood
```

Reading gives 500 at a time; when `nextOffset` is not null, ask again with `&offset=` it.
Without `from` and `to` it is today.
