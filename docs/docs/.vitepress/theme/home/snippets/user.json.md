```json:no-line-numbers
{
  "type": "object",
  "properties": {
    "id": { "type": "integer" },
    "email": { "title": "Email", "pattern": "…" },
    "name": { "title": "Name", "minLength": 2 },
    "plan": { "enum": ["free", "pro"], … }
  }
}
```
