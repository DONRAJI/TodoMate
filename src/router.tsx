import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from '@/components';
import { HomePage, TasksPage, CalendarPage, NotesPage, SettingsPage, LoginPage } from '@/pages';

export const router = createBrowserRouter([
    {
        path: '/login',
        element: <LoginPage />,
    },
    {
        path: '/',
        element: <AppLayout />,
        children: [
            { index: true, element: <HomePage /> },
            { path: 'tasks', element: <TasksPage /> },
            { path: 'calendar', element: <CalendarPage /> },
            { path: 'notes', element: <NotesPage /> },
            { path: 'settings', element: <SettingsPage /> },
        ],
    },
]);
