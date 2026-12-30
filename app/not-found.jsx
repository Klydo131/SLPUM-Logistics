import Link from 'next/link';
import { Main } from './components/parts.jsx';

export default () => <Main title="Not here"><section className="narrow"><h1>This page does not exist, or it is not shared with your account.</h1><p><Link href="/">Go to the first page</Link></p></section></Main>;
