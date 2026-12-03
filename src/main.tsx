import { start } from './start';
import './index.css';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('index.html has no element with id "root"');
}
start(container);
