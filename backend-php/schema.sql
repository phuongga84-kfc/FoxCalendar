CREATE TABLE fox_records (
 kind VARCHAR(40) NOT NULL,
 id VARCHAR(128) NOT NULL,
 owner_id VARCHAR(64) NOT NULL,
 lookup_key VARCHAR(255) NULL,
 payload LONGTEXT NOT NULL,
 PRIMARY KEY(kind,id),
 UNIQUE KEY unique_lookup(kind,lookup_key),
 INDEX by_owner(kind,owner_id),
 CHECK (JSON_VALID(payload))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE fox_lock (id INT PRIMARY KEY) ENGINE=InnoDB;
INSERT INTO fox_lock VALUES(1);
