import PropTypes from "prop-types"
import React, { useEffect, useRef, useState } from "react"
import { panelFetch, isPanelApi } from "../../helpers/panelRequest"
import { getApiUrl } from "../../helpers/apiRoutes.jsx"
import { getAccessToken } from "../../helpers/authStorage.jsx"

import { useAuth } from "../../context/AuthContext.jsx"
export default function ScopedMedia(props) {
  const { user, selectedSchoolId } = useAuth()
  return (
    <PrivateMedia
      key={[user?.id, selectedSchoolId, props.url].join(":")}
      {...props}
    />
  )
}
function PrivateMedia({ url, name, audioRef, onPlay }) {
  const [file, setFile] = useState(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const active = useRef(null)
  const object = useRef(null)
  useEffect(
    () => () => {
      active.current?.abort()
      if (object.current) URL.revokeObjectURL(object.current)
    },
    [],
  )
  async function load() {
    if (active.current) return
    const match = /^([/]files[/]\d+[/]download)#([A-Za-z0-9._-]+)$/.exec(url)
    const target = match && getApiUrl(match[1])
    const token = getAccessToken()
    if (
      !target ||
      !token ||
      !isPanelApi({ url: target, baseURL: window.location.href })
    )
      return setError("فهرست را دوباره دریافت کنید.")
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setError("")
    try {
      const result = await panelFetch(target, {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ downloadToken: match[2] }),
      })
      if (result.status !== 200) throw new Error()
      const blob = await result.blob()
      if (controller.signal.aborted || token !== getAccessToken()) return
      const audio = /^audio\/(mpeg|mp3|ogg|wav|x-wav|mp4|aac|webm|opus)$/i.test(
        blob.type,
      )
      if (!audio && blob.type !== "application/octet-stream") throw new Error()
      object.current = URL.createObjectURL(blob)
      setFile({ src: object.current, audio })
    } catch {
      if (!controller.signal.aborted)
        setError(
          "دریافت فایل ممکن نشد. دسترسی را بررسی و فهرست را دوباره دریافت کنید.",
        )
    } finally {
      if (active.current === controller) active.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  if (file)
    return (
      <>
        {file.audio && (
          <audio controls ref={audioRef} onPlay={onPlay} src={file.src} />
        )}{" "}
        <a download={name || "download"} href={file.src}>
          دانلود
        </a>
      </>
    )
  return (
    <>
      <button
        type="button"
        className="btn btn-link"
        onClick={
          busy
            ? () => {
                active.current?.abort()
                active.current = null
                setBusy(false)
              }
            : load
        }
      >
        {busy ? "لغو" : "دریافت فایل"}
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  )
}

ScopedMedia.propTypes = { url: PropTypes.string.isRequired }
PrivateMedia.propTypes = {
  url: PropTypes.string.isRequired,
  name: PropTypes.string,
  audioRef: PropTypes.func,
  onPlay: PropTypes.func,
}
