-- AlterTable
ALTER TABLE "Institution" ADD COLUMN "isFounder" BOOLEAN NOT NULL DEFAULT false;

-- Offres dont une candidature est déjà acceptée (statut CONTACTED) : retirées de la publication.
-- Elles sont conservées (statut FILLED), aucune donnée n'est supprimée.
UPDATE "JobOffer" SET "status" = 'FILLED'
WHERE "status" = 'ACTIVE'
  AND "id" IN (SELECT "jobOfferId" FROM "JobApplication" WHERE "status" = 'CONTACTED');
