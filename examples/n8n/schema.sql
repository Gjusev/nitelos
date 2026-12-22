-- Three approved refunds. The status of R-1042 has a trailing space.
CREATE TABLE refund_requests (id text PRIMARY KEY, status text NOT NULL);
CREATE TABLE refunds (id text NOT NULL);
INSERT INTO refund_requests VALUES ('R-1041', 'approved'), ('R-1042', 'approved '), ('R-1043', 'approved');
