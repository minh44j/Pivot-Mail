-- Which of our two addresses a phone's Pivot Mail lives on (Minhaj 2026-12-23: alerts only came up when the app was opened).
-- With it an alert can be sent in the form an iPhone shows by itself, without first waking the app's own code; that form must name the
-- full address a tap opens. Empty for phones signed up before; filled the next time Pivot Mail is opened on them.
alter table push_subscriptions add column if not exists site text not null default '' check (length(site) < 100);
