-- Corrige os tipos e as descrições dos canais sociais.
-- Mantém todas as publicações externas bloqueadas até autorização oficial.

UPDATE channels
SET account_type = 'personal',
    status = 'blocked',
    notes = 'Conta pessoal mantida; publicação automática desativada'
WHERE channel = 'instagram';

UPDATE channels
SET account_type = 'business_page',
    status = 'blocked',
    notes = 'Página comercial; publicação bloqueada até autorização oficial da Página'
WHERE channel = 'facebook_page';

UPDATE channels
SET account_type = 'creator',
    status = 'pending_approval',
    notes = 'Exige aplicativo, autorização e auditoria para publicações públicas'
WHERE channel = 'tiktok';