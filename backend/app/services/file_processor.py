import os
import logging
from typing import Optional
from pathlib import Path

from app.core.config import settings

logger = logging.getLogger(__name__)


class FileProcessor:
    """Process uploaded files to extract text content"""

    # Pull limits from central settings so the API surface stays in one place.
    ALLOWED_EXTENSIONS = set(settings.ALLOWED_EXTENSIONS)
    MAX_FILE_SIZE = settings.MAX_FILE_SIZE

    @staticmethod
    def validate_file(file_path: str, file_size: int) -> tuple[bool, Optional[str]]:
        """Validate file extension and size"""
        ext = Path(file_path).suffix.lower()
        if ext not in FileProcessor.ALLOWED_EXTENSIONS:
            return False, f"File type {ext} not allowed. Allowed: {', '.join(FileProcessor.ALLOWED_EXTENSIONS)}"
        
        if file_size > FileProcessor.MAX_FILE_SIZE:
            return False, f"File size {file_size} exceeds maximum {FileProcessor.MAX_FILE_SIZE}"
        
        return True, None

    @staticmethod
    def extract_text(file_path: str) -> str:
        """Extract text from various file formats"""
        ext = Path(file_path).suffix.lower()
        
        try:
            if ext == '.txt' or ext == '.md':
                return FileProcessor._extract_txt(file_path)
            elif ext == '.pdf':
                return FileProcessor._extract_pdf(file_path)
            elif ext == '.docx':
                return FileProcessor._extract_docx(file_path)
            else:
                raise ValueError(f"Unsupported file type: {ext}")
        except Exception as e:
            logger.error(f"Text extraction failed for {file_path}: {e}")
            raise

    @staticmethod
    def _extract_txt(file_path: str) -> str:
        with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
            return f.read()

    @staticmethod
    def _extract_pdf(file_path: str) -> str:
        try:
            import PyPDF2
            text = ""
            with open(file_path, 'rb') as f:
                reader = PyPDF2.PdfReader(f)
                for page in reader.pages:
                    text += page.extract_text() + "\n"
            return text
        except ImportError:
            logger.warning("PyPDF2 not installed, returning empty string")
            return ""

    @staticmethod
    def _extract_docx(file_path: str) -> str:
        try:
            from docx import Document
            doc = Document(file_path)
            text = ""
            for para in doc.paragraphs:
                text += para.text + "\n"
            return text
        except ImportError:
            logger.warning("python-docx not installed, returning empty string")
            return ""

    @staticmethod
    def save_uploaded_file(file_content: bytes, filename: str, upload_dir: str = "uploads") -> str:
        """Save uploaded file and return path"""
        os.makedirs(upload_dir, exist_ok=True)
        
        # Generate unique filename
        import uuid
        ext = Path(filename).suffix
        unique_name = f"{uuid.uuid4()}{ext}"
        file_path = os.path.join(upload_dir, unique_name)
        
        with open(file_path, 'wb') as f:
            f.write(file_content)
        
        return file_path