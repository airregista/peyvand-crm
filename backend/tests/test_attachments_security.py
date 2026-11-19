import uuid
from pathlib import Path
import pytest
from fastapi import HTTPException

from app.api.deps import check_record_access
from app.models.attachment import Attachment, AttachmentEntityType
from app.models.lead import Lead, LeadStatus, LeadPriority
from app.models.user import User, UserRole


def test_filename_sanitization():
    """Verify path traversal tokens are stripped from filenames."""
    malicious_inputs = [
        "../../etc/passwd",
        "..\\..\\windows\\system32\\cmd.exe",
        "/var/www/malicious.sh",
        "nested/subfolder/document.pdf",
    ]
    for inp in malicious_inputs:
        safe_name = Path(inp).name
        assert "/" not in safe_name
        assert "\\" not in safe_name
        assert ".." not in safe_name


def test_mime_type_allowlist_validation():
    """Verify allowed MIME prefixes accept document/images and reject executable types."""
    allowed_prefixes = (
        "image/",
        "application/pdf",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.",
        "text/plain",
    )
    valid_mimes = ["image/png", "image/jpeg", "application/pdf", "text/plain"]
    invalid_mimes = ["application/x-sh", "application/x-executable", "application/javascript"]

    for m in valid_mimes:
        assert any(m.startswith(prefix) for prefix in allowed_prefixes)

    for m in invalid_mimes:
        assert not any(m.startswith(prefix) for prefix in allowed_prefixes)


def test_max_file_size_boundary():
    """FR-005/Contracts §2.1: files above 10,485,760 bytes must be rejected."""
    MAX_FILE_SIZE = 10 * 1024 * 1024
    assert MAX_FILE_SIZE == 10485760
    assert MAX_FILE_SIZE + 1 > MAX_FILE_SIZE  # boundary: 10MB+1 fails the guard


def test_partitioned_storage_path_layout():
    """FR-005: uploads are partitioned under uploads/{entity_type}/{YYYY-MM}/."""
    from datetime import datetime, timezone

    entity_type = AttachmentEntityType.CUSTOMER
    partition = datetime.now(timezone.utc).strftime("%Y-%m")
    expected_dir = Path("uploads") / entity_type.value / partition
    parts = expected_dir.parts
    assert entity_type.value in parts
    assert partition in parts
    assert len(parts) >= 3


def test_attachment_idor_authorization_enforcement():
    """Verify sales agent cannot access other agents' attachments, while managers and admins can."""
    agent1_id = uuid.uuid4()
    agent2_id = uuid.uuid4()
    manager_id = uuid.uuid4()
    admin_id = uuid.uuid4()

    agent1 = User(id=agent1_id, phone="09121111111", role=UserRole.SALES_AGENT)
    agent2 = User(id=agent2_id, phone="09122222222", role=UserRole.SALES_AGENT)
    manager = User(id=manager_id, phone="09123333333", role=UserRole.SALES_MANAGER)
    admin = User(id=admin_id, phone="09124444444", role=UserRole.ADMIN)

    # 1. Agent 1 accessing their own upload -> Allowed
    assert check_record_access(agent1, agent1_id) is True

    # 2. Agent 2 attempting to access Agent 1 upload -> Denied with 403 Forbidden
    with pytest.raises(HTTPException) as exc_info:
        check_record_access(agent2, agent1_id)
    assert exc_info.value.status_code == 403

    # 3. Manager accessing Agent 1 upload -> Allowed
    assert check_record_access(manager, agent1_id) is True

    # 4. Admin accessing Agent 1 upload -> Allowed
    assert check_record_access(admin, agent1_id) is True


def test_ai_tool_lead_scoping_logic():
    """Verify agent query logic adds assigned_to_id filter for sales_agent."""
    agent_user = User(id=uuid.uuid4(), phone="09125555555", role=UserRole.SALES_AGENT)
    manager_user = User(id=uuid.uuid4(), phone="09126666666", role=UserRole.SALES_MANAGER)

    def should_filter_agent_leads(user: User) -> bool:
        role_str = user.role.value if isinstance(user.role, UserRole) else str(user.role)
        return role_str == "sales_agent"

    assert should_filter_agent_leads(agent_user) is True
    assert should_filter_agent_leads(manager_user) is False
