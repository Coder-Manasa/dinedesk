import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { AdminMenuView } from './views/AdminMenuView';
import { CustomerMenuView } from './views/CustomerMenuView';
import { FloorPlanView } from './views/FloorPlanView';
import { KitchenDisplayView } from './views/KitchenDisplayView';
import { OrderHistoryView } from './views/OrderHistoryView';
import { OrderStatusView } from './views/OrderStatusView';
import { ReservationsView } from './views/ReservationsView';
import { SplitCheckView } from './views/SplitCheckView';
import { StaffAnalyticsView } from './views/StaffAnalyticsView';
import { StaffScheduleView } from './views/StaffScheduleView';

function DineDeskRouter() {
  const { route } = useStore();

  switch (route) {
    case 'menu':
      return <CustomerMenuView />;
    case 'reservations':
      return <ReservationsView />;
    case 'status':
      return <OrderStatusView />;
    case 'split-check':
      return <SplitCheckView />;
    case 'history':
      return <OrderHistoryView />;
    case 'kitchen':
      return <KitchenDisplayView />;
    case 'floor':
      return <FloorPlanView />;
    case 'admin-menu':
      return <AdminMenuView />;
    case 'analytics':
      return <StaffAnalyticsView />;
    case 'staff':
      return <StaffScheduleView />;
    default:
      return <CustomerMenuView />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell>
          <DineDeskRouter />
        </AppShell>
      </StoreProvider>
    </ErrorBoundary>
  );
}
