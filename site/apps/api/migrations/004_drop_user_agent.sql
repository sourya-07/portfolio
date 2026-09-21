-- 004: stop keeping the visitor's browser name (user agent). Nothing ever read it, and the privacy line
-- on the site names only what is kept: name, email, company, message, and the address as an HMAC
-- (ip_hmac, used only for abuse checks). Any values already stored go with the column.

alter table contact_messages drop column user_agent;
