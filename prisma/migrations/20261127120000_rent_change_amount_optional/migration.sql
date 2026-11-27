-- A rent increase whose amount is contradictory is stored without an amount (rent unclear from that date).
ALTER TABLE "RentChange" ALTER COLUMN "amount" DROP NOT NULL;
