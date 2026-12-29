import Dashboard from './Dashboard.jsx';
import Customers from './Customers.jsx';
import Orders from './Orders.jsx';
import NewOrder from './NewOrder.jsx';
import Reports from './Reports.jsx';
import Settings from './Settings.jsx';

export default function App() {
  const page = document.getElementById('react-app')?.dataset.page;
  if (page === 'orders') return <Orders />;
  if (page === 'customers') return <Customers />;
  if (page === 'new-order') return <NewOrder />;
  if (page === 'reports') return <Reports />;
  if (page === 'settings') return <Settings />;
  return <Dashboard />;
}
