import inspect
import threading
from dataclasses import dataclass
from typing import Any, Optional, Sequence, Tuple
import nodes

@dataclass(frozen=True)
class NodeSpec:
    name: str
    cls: Any
    function_name: str
    is_v3_execute: bool

_REGISTRY_LOCK = threading.Lock()
_NODE_SPEC_CACHE = {}

def clear_node_registry_cache() -> None:
    with _REGISTRY_LOCK:
        _NODE_SPEC_CACHE.clear()

def _validate_node_candidate(name: str, cls: Any, required_params: Sequence[str] = ()) -> Optional[NodeSpec]:
    if cls is None:
        return None
    is_v3 = hasattr(cls, "execute") and callable(getattr(cls, "execute"))
    fn_name = "execute" if is_v3 else getattr(cls, "FUNCTION", "")
    if not fn_name or not hasattr(cls, fn_name):
        return None

    target_callable = getattr(cls, "execute") if is_v3 else getattr(cls, fn_name)
    if not callable(target_callable):
        return None

    if required_params:
        try:
            sig = inspect.signature(target_callable)
            params = sig.parameters
            has_var_kw = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values())
            if not has_var_kw:
                for req in required_params:
                    if req not in params:
                        return None
        except (TypeError, ValueError):
            pass

    return NodeSpec(name=name, cls=cls, function_name=fn_name, is_v3_execute=is_v3)

def resolve_node_class(
    hints: Sequence[str],
    required_params: Sequence[str] = (),
    allow_substring: bool = True,
) -> Optional[NodeSpec]:
    cache_key = (tuple(hints), tuple(required_params), bool(allow_substring))
    with _REGISTRY_LOCK:
        if cache_key in _NODE_SPEC_CACHE:
            return _NODE_SPEC_CACHE[cache_key]

    mappings = getattr(nodes, "NODE_CLASS_MAPPINGS", {})
    found_spec: Optional[NodeSpec] = None

    for h in hints:
        if h in mappings:
            spec = _validate_node_candidate(h, mappings[h], required_params=required_params)
            if spec is not None:
                found_spec = spec
                break

    if found_spec is None and allow_substring:
        for k, cls in mappings.items():
            kl = k.lower()
            for h in hints:
                if h.lower() in kl:
                    spec = _validate_node_candidate(k, cls, required_params=required_params)
                    if spec is not None:
                        found_spec = spec
                        break
            if found_spec is not None:
                break

    with _REGISTRY_LOCK:
        _NODE_SPEC_CACHE[cache_key] = found_spec
    return found_spec

def unwrap_node_output(res: Any) -> Any:
    if hasattr(res, "args"):
        res = res.args
    if isinstance(res, dict) and "result" in res:
        res = res["result"]
    return res

def invoke_node(spec: NodeSpec, *args, **kwargs) -> Any:
    if spec is None or spec.cls is None:
        raise RuntimeError("Не передан корректный адаптер узла ComfyUI.")
    if spec.is_v3_execute:
        raw = spec.cls.execute(*args, **kwargs) if args else spec.cls.execute(**kwargs)
    else:
        instance = spec.cls()
        fn = getattr(instance, spec.function_name)
        raw = fn(*args, **kwargs) if args else fn(**kwargs)
    return unwrap_node_output(raw)
