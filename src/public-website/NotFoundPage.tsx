import { Link } from 'react-router-dom';
import { usePageTitle } from '../shared/ui';

export default function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">404</span>
        <h1 className="h-display">This page is off the grid.</h1>
        <p className="lede">
          The address you followed does not lead anywhere in the ArtPlugin
          ecosystem. The homepage and app lineup are one click away.
        </p>
        <div className="suite-btns">
          <Link to="/" className="btn-primary">Go home</Link>
          <Link to="/apps" className="btn-ghost">Browse apps</Link>
        </div>
      </div>
    </div>
  );
}
