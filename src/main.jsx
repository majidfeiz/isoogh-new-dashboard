import React from "react"
import { API_BASE_URL } from "./helpers/apiRoutes.jsx"
import ReactDOM from "react-dom/client"
import App from "./App"
import * as serviceWorker from "./serviceWorker"
import { BrowserRouter } from "react-router-dom"
import "./i18n"
import { Provider } from "react-redux"
import store from "./store"
import { AuthProvider } from "./context/AuthContext.jsx"
import BaleMiniApp from "./pages/BaleMiniApp/BaleMiniApp.jsx"

import { showUpdateNotice } from "./helpers/updateNotice"

window.addEventListener("vite:preloadError", showUpdateNotice)
ReactDOM.createRoot(document.getElementById('root')).render(
  !API_BASE_URL ? (
    <main role="alert" dir="rtl">آدرس سرویس پنل تنظیم نشده یا معتبر نیست. تنظیم VITE_API_BASE_URL را بررسی کنید.</main>
  ) : <React.Fragment>
    <Provider store={store}>
      {window.location.pathname.startsWith("/bale-mini-app") ? <BaleMiniApp /> : <AuthProvider><BrowserRouter><App /></BrowserRouter></AuthProvider>}
    </Provider>
  </React.Fragment>
)

serviceWorker.unregister()
