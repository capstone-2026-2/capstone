import { TeamWorkspace } from '@/components/team-workspace';
import { DemoTour } from '@/components/demo-tour';
export default function Home() {
  return (
    <>
      <TeamWorkspace />
      {process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true' && <DemoTour />}
    </>
  );
}
