# Verso Family

PWA privata per prenotare la Toyota Verso della famiglia.

## Stato attuale

Questa versione contiene l’interfaccia mobile, il calendario, il limite visivo di tre settimane, la raccolta di nome/orari/motivo e il collegamento al database Supabase.

## Prossimo collegamento necessario

Il file `supabase-schema.sql` va eseguito una volta nell’SQL Editor del progetto Supabase. Dopo questo passaggio le prenotazioni saranno condivise tra i quattro iPhone e aggiornate in tempo reale. Per le notifiche in background e il promemoria della domenica alle 17:00 servirà ancora una Edge Function con Web Push.
