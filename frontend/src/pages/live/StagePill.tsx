import type { Stage } from "../../api";
import { t } from "../../language";
import { STAGE_COLOURS, STAGE_WORDS } from "../../stages";

export function StagePill({ stage }: { stage: Stage }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${STAGE_COLOURS[stage]}`}>
      {t(STAGE_WORDS[stage])}
    </span>
  );
}
