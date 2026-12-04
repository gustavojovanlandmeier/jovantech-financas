-- 04/12/2026: forma de pagamento por lançamento (Pix, Boleto, Pix agendado...). Parcelas = um lançamento por parcela.
alter table public.lancamentos add column if not exists forma text;
