CREATE TABLE IF NOT EXISTS attachments(
 record_id INTEGER PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE,
 payload TEXT NOT NULL
);
INSERT INTO attachments(record_id,payload)
 SELECT id,json_extract(data,'$.Attachment') FROM records
 WHERE json_type(data,'$.Attachment')='text';
UPDATE records SET data=json_remove(data,'$.Attachment') WHERE json_type(data,'$.Attachment') IS NOT NULL;
CREATE INDEX IF NOT EXISTS assigned_schedule ON records(kind,lower(trim(data->>'Assigned')),deleted,data->>'Start');
CREATE INDEX IF NOT EXISTS shifts_by_owner ON records(owner,kind,id);
CREATE INDEX IF NOT EXISTS posted_payments ON records(kind,cast(data->>'Bill ID' as integer));
PRAGMA user_version=2;
