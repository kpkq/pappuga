import { Navigate, useLocation, useParams } from 'react-router-dom';
import CasesTrain from '../modules/cases/ui/CasesTrain';
import ChunksTrain from '../modules/chunks/ui/ChunksTrain';
import DialogsTrain from '../modules/dialogs/ui/DialogsTrain';
import VerbsTrain from '../modules/verbs/ui/VerbsTrain';
import { DEFAULT_MODULE, isModuleId, trainPath } from '../modules/registry';
import { ModuleTabs } from '../ui/ModuleTabs';

/** /train/:module — тренировка выбранного модуля. /train и неизвестный модуль → падежи (state с пресетом сохраняется). */
export default function TrainPage() {
  const { module } = useParams();
  const location = useLocation();
  if (!isModuleId(module)) return <Navigate to={trainPath(DEFAULT_MODULE)} replace state={location.state} />;

  return (
    <div className="space-y-4 sm:space-y-6">
      <ModuleTabs active={module} hrefOf={trainPath} />
      {module === 'cases' ? (
        <CasesTrain />
      ) : module === 'chunks' ? (
        <ChunksTrain />
      ) : module === 'verbs' ? (
        <VerbsTrain />
      ) : (
        <DialogsTrain />
      )}
    </div>
  );
}
