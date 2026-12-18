import { Link } from 'react-router-dom';
import { Empty } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <div className="space-y-3">
      <Empty title="Page not found">The page you opened does not exist.</Empty>
      <Link to="/" className="btn btn-primary">Go home</Link>
    </div>
  );
}
