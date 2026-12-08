import React from 'react';
import { RouteObject } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DriverVerifyLoginPage from './pages/DriverVerifyLoginPage';

export const loginRoutes: RouteObject[] = [
    {
        path: 'login',
        element: <LoginPage />,
    },
    {
        path: 'login/verify-otp',
        element: <DriverVerifyLoginPage />,
    },
];
