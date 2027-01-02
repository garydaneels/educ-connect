import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Footer } from "@/components/Footer";

export const metadata = {
  title: "Conditions générales de vente – Educ-Connect",
  description: "Conditions générales de vente des abonnements et offres payantes pour les institutions sur Educ-Connect.",
};

export default function CGVPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "linear-gradient(135deg, #f1e5da 0%, #e3d8e8 50%, #fdcba4 100%)" }}>
      <header className="bg-white/80 backdrop-blur-sm border-b border-stone-100 px-4 sm:px-6 py-4 flex justify-between items-center sticky top-0 z-10">
        <Link href="/"><Logo /></Link>
        <Link href="/" className="text-sm text-stone-600 hover:text-stone-900 border border-stone-200 bg-white hover:bg-stone-50 px-4 h-11 flex items-center rounded-xl transition-colors font-medium">
          ← Retour
        </Link>
      </header>

      <main className="flex-1 max-w-3xl mx-auto px-5 py-12 w-full">
        <h1 className="text-3xl font-medium text-stone-900 mb-2">Conditions générales de vente</h1>
        <p className="text-sm text-stone-500 mb-10">Dernière mise à jour : décembre 2026</p>

        <div className="space-y-8 text-stone-800 leading-relaxed">
          <section>
            <h2 className="text-lg font-medium text-stone-900 mb-3">1. Objet</h2>
            <p>
              Les présentes conditions s&apos;appliquent aux abonnements et aux offres payantes souscrits par les institutions
              sur la plateforme Educ-Connect. Elles complètent les{" "}
              <Link href="/cgu" className="text-orange-600 hover:underline">conditions générales d&apos;utilisation</Link>.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-medium text-stone-900 mb-3">2. Tarifs</h2>
            <p className="mb-3">
              Les prix sont exprimés hors TVA (HT). La TVA belge de 21 % est ajoutée, sauf exonération applicable.
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Abonnement de base</strong> : 120 € HT par an.</li>
              <li><strong>Tarif fondateur</strong> : 75 € HT par an, limité à 20 institutions. Une place est attribuée dès que le paiement de l&apos;abonnement annuel à ce tarif est confirmé. Lorsque les 20 places sont prises, le tarif plein de 120 € HT par an s&apos;applique. Ce tarif est aussi accordé aux institutions désignées comme fondatrices par Educ-Connect.</li>
              <li><strong>Établissements scolaires</strong> : 100 € HT par année scolaire.</li>
              <li><strong>Offre d&apos;emploi</strong> (CDI, CDD, intérim, bénévolat) : 75 € HT par offre.</li>
              <li><strong>Jobs étudiants</strong> : inclus et sans limite de nombre dans tout abonnement actif.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-medium text-stone-900 mb-3">3. Durée et publication</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Abonnement de base</strong> : un an à partir de la date d&apos;activation.</li>
              <li><strong>Abonnement scolaire</strong> : du 1er septembre au 30 juin de l&apos;année scolaire.</li>
              <li>Les offres ne sont pas limitées dans le temps.</li>
              <li>Une offre, qu&apos;il s&apos;agisse d&apos;un emploi ou d&apos;un job étudiant, est retirée de la publication dès qu&apos;une candidature à cette offre est acceptée.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-medium text-stone-900 mb-3">4. Paiement</h2>
            <p>
              Le paiement se fait par virement bancaire sur le compte indiqué sur la page d&apos;abonnement, en mentionnant la
              communication de référence fournie. L&apos;abonnement est activé après confirmation du virement par Educ-Connect.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-medium text-stone-900 mb-3">5. Renouvellement</h2>
            <p>
              L&apos;abonnement n&apos;est pas renouvelé automatiquement. À la fin de la période, l&apos;institution n&apos;est plus visible
              sur la plateforme et ses offres ne sont plus publiées. Pour continuer, elle doit souscrire un nouvel abonnement.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-medium text-stone-900 mb-3">6. Résiliation</h2>
            <p>
              L&apos;institution peut résilier son abonnement à tout moment. La résiliation prend effet immédiatement et
              n&apos;ouvre droit à aucun remboursement.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-medium text-stone-900 mb-3">7. Droit applicable et éditeur</h2>
            <p>
              Les présentes conditions sont régies par le droit belge. L&apos;identité de l&apos;éditeur de la plateforme figure dans les{" "}
              <Link href="/mentions-legales" className="text-orange-600 hover:underline">mentions légales</Link>.
              Pour toute question : <a href="mailto:edu-connect@outlook.be" className="text-orange-600 hover:underline">edu-connect@outlook.be</a>.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
