import PropTypes from "prop-types"
import React, { lazy, Suspense } from "react"

const PrivateMedia = lazy(() => import("./PrivateMedia.jsx"))
export const isPrivateMedia = (url) =>
  typeof url === "string" &&
  url.startsWith("/files/") &&
  url.includes("/download#")

function ScopedMedia(props) {
  return (
    <Suspense fallback="در حال آماده‌سازی">
      <PrivateMedia {...props} />
    </Suspense>
  )
}

export default function MediaLink({ children, url, ...props }) {
  if (isPrivateMedia(url)) return <ScopedMedia url={url} {...props} />
  return /^(https?:\/\/|blob:|\/(?![/\\]))/i.test(url || "")
    ? children
    : "فایل در دسترس نیست"
}

MediaLink.propTypes = { children: PropTypes.node, url: PropTypes.string }
