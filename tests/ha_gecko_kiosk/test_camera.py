"""Run the registered camera service on the memory-only protocol test host."""
import asyncio
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from test_protocol import FakeHass, kiosk, mqtt_stub


async def register_camera():
    host = FakeHass()
    actions = {}

    def register(domain, name, handler, *, schema):
        actions[domain + "." + name] = (handler, schema)

    host.services = SimpleNamespace(async_register=register)
    host.config_entries = SimpleNamespace(async_entries=lambda _: [])
    host.bus.async_listen_once = Mock()
    with (
        patch.object(kiosk, "_register_panel", AsyncMock()),
        patch.object(kiosk.websocket_api, "async_register_command", Mock(), create=True),
        patch.object(mqtt_stub, "async_subscribe", AsyncMock(), create=True),
    ):
        await kiosk.async_setup(host, {})
    handler, schema = actions["ha_gecko_kiosk.camera"]
    # The protocol host stubs vol.Schema as a dictionary. Exercise its action list too.
    async def dispatch(data):
        if data["action"] not in schema["action"]:
            raise ValueError("Invalid camera action")
        await handler(SimpleNamespace(data=data))
    return host, dispatch


class RegisteredCameraTest(unittest.TestCase):
    def test_select_switch_hide_and_stop(self):
        async def run():
            host, dispatch = await register_camera()
            kiosk._ensure_kiosk(host, "test_panel")["capabilities"] = {
                "compatible": True, "capabilities": ["camera.external"],
                "resources": {"cameras": ["entry", "yard"]},
            }
            sequence = [
                ("prewarm", "entry"), ("show", "entry"), ("show", "yard"),
                ("hide", "yard"), ("show", "entry"), ("stop", "entry"),
            ]
            for action, camera in sequence:
                await dispatch(dict(kiosk="test_panel", action=action, camera=camera))
            self.assertEqual(host.publishes, [
                ("ha_kiosk/test_panel/command/camera", {"action": action, "camera": camera}, 1, False)
                for action, camera in sequence
            ])
            with self.assertRaises(ValueError):
                await dispatch(dict(kiosk="test_panel", action="switch", camera="yard"))
            with self.assertRaises(kiosk.vol.Invalid):
                await dispatch(dict(kiosk="test_panel", action="show", camera="invalid/alias"))
            kiosk._ensure_kiosk(host, "test_panel")["capabilities"]["capabilities"] = []
            with self.assertRaises(kiosk.vol.Invalid):
                await dispatch(dict(kiosk="test_panel", action="show", camera="entry"))
            self.assertEqual(len(sequence), len(host.publishes))
        asyncio.run(run())
