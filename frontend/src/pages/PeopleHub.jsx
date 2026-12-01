import { useLocation } from 'react-router-dom';

const FRAME_BASE = `${import.meta.env.BASE_URL}people-app`;

export default function PeopleHubPage() {
  const { pathname, search } = useLocation();
  const inner = pathname.replace(/^\/people\/?/, '').replace(/^beranda\/?/, '');

  return (
    <iframe
      title="People Hub"
      src={`${FRAME_BASE}/${inner}${search}`}
      className="w-full h-[calc(100vh-6rem)] border-0 rounded-xl"
    />
  );
}