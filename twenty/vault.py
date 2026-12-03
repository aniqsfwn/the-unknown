import base64
import ctypes
import os

ENTROPY = b"the-unknown/warden-key"
UI_FORBIDDEN = 0x1


class VaultError(Exception):
    pass


class Blob(ctypes.Structure):
    _fields_ = [("size", ctypes.c_uint32), ("data", ctypes.POINTER(ctypes.c_char))]


def blob_of(buffer: ctypes.Array) -> Blob:
    return Blob(len(buffer), ctypes.cast(buffer, ctypes.POINTER(ctypes.c_char)))


def dpapi(function_name: str, data: bytes) -> bytes:
    crypt32 = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.LocalFree.argtypes = [ctypes.c_void_p]
    source = ctypes.create_string_buffer(data, len(data))
    entropy = ctypes.create_string_buffer(ENTROPY, len(ENTROPY))
    result = Blob()
    done = getattr(crypt32, function_name)(ctypes.byref(blob_of(source)), None, ctypes.byref(blob_of(entropy)), None,
                                           None, UI_FORBIDDEN, ctypes.byref(result))
    if not done:
        raise VaultError(f"Windows could not {'lock' if function_name == 'CryptProtectData' else 'unlock'} the key.")
    try:
        return ctypes.string_at(result.data, result.size)
    finally:
        kernel32.LocalFree(ctypes.cast(result.data, ctypes.c_void_p))


def seal(text: str) -> str:
    if os.name == "nt":
        return "dpapi:" + base64.b64encode(dpapi("CryptProtectData", text.encode())).decode()
    return "plain:" + base64.b64encode(text.encode()).decode()


def unseal(sealed: str) -> str:
    kind, _, body = sealed.partition(":")
    try:
        data = base64.b64decode(body, validate=True)
    except ValueError:
        raise VaultError("The saved key is damaged.") from None
    if kind == "dpapi" and os.name == "nt":
        return dpapi("CryptUnprotectData", data).decode()
    if kind == "plain":
        return data.decode()
    raise VaultError("The saved key was locked on another computer.")
