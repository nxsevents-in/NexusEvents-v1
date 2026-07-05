-- Cleanup: Drop the old payment_rejections table now that it has been migrated to payment_history
DROP TABLE IF EXISTS public.payment_rejections;
