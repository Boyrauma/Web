-- Keep conflicting historical profiles, notes and display numbers intact.
WITH candidates AS (
  SELECT id, regexp_replace("phoneKey", '^(\+84|0084)', '0') AS canonical
  FROM "Customer"
  WHERE "phoneKey" ~ '^(\+84|0084)([35789][0-9]{8}|2[0-9]{9})$'
), preferred AS (
  SELECT DISTINCT ON (canonical) id, canonical
  FROM candidates
  ORDER BY canonical, id
)
UPDATE "Customer" AS c SET "phoneKey" = p.canonical
FROM preferred AS p
WHERE c.id = p.id
  AND NOT EXISTS (SELECT 1 FROM "Customer" AS existing WHERE existing."phoneKey" = p.canonical);
