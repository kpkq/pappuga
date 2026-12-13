import { useSearchParams } from 'react-router-dom';
import CasesStats from '../modules/cases/ui/CasesStats';
import ChunksStats from '../modules/chunks/ui/ChunksStats';
import DialogsSoon from '../modules/dialogs/ui/DialogsSoon';
import VerbsStats from '../modules/verbs/ui/VerbsStats';
import { DEFAULT_MODULE, isModuleId, statsPath } from '../modules/registry';
import { ModuleTabs } from '../ui/ModuleTabs';
import { t } from '../core/i18n';

/** /stats?module=chunks — статистика по модулю; без параметра — падежи. */
export default function StatsPage() {
  const [params] = useSearchParams();
  const raw = params.get('module');
  const module = isModuleId(raw) ? raw : DEFAULT_MODULE;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t({ ru: 'Статистика', pl: 'Statystyki' })}</h1>
      <ModuleTabs active={module} hrefOf={statsPath} />
      {module === 'cases' ? (
        <CasesStats />
      ) : module === 'chunks' ? (
        <ChunksStats />
      ) : module === 'verbs' ? (
        <VerbsStats />
      ) : (
        <DialogsSoon />
      )}
    </div>
  );
}
