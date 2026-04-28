import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom"
import { AppLayout } from "@/components/layout/AppLayout"
import { LandingPage } from "@/pages/LandingPage"
import { LoginPage } from "@/pages/LoginPage"
import { RegisterPage } from "@/pages/RegisterPage"
import { AnnotatePage } from "@/pages/AnnotatePage"
import { HistoryPage } from "@/pages/HistoryPage"
import { DashboardPage } from "@/pages/DashboardPage"
import { ApiKeysPage } from "@/pages/ApiKeysPage"
import { ProfilePage } from "@/pages/ProfilePage"

const router = createBrowserRouter([
  // Публичные маршруты
  {
    path: "/",
    element: <LandingPage />,
  },
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/register",
    element: <RegisterPage />,
  },
  // Защищённые маршруты (AppLayout проверяет токен и редиректит на /login если нет)
  {
    element: <AppLayout />,
    children: [
      {
        path: "/annotate",
        element: <AnnotatePage />,
      },
      {
        path: "/history",
        element: <HistoryPage />,
      },
      {
        path: "/dashboard",
        element: <DashboardPage />,
      },
      {
        path: "/settings/keys",
        element: <ApiKeysPage />,
      },
      {
        path: "/settings/profile",
        element: <ProfilePage />,
      },
    ],
  },
  // Фолбэк
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
