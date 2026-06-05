import io

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import Response
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.db.models import UploadedImage
from app.db.session import get_db
from app.routers.auth import get_current_admin
from app.schemas import UploadOut

router = APIRouter(prefix='/uploads', tags=['uploads'])

MAX_IMAGE_SIZE = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {
    'image/jpeg',
    'image/png',
    'image/webp',
}

# Formato real detectado pelo Pillow -> content-type confiável.
# Não confiamos no content-type informado pelo cliente (pode ser forjado).
PIL_FORMAT_TO_CONTENT_TYPE = {
    'JPEG': 'image/jpeg',
    'PNG': 'image/png',
    'WEBP': 'image/webp',
}


@router.post('/admin', response_model=UploadOut)
async def upload_image(
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    # 1ª barreira: content-type declarado (rápido, mas falsificável).
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail='Formato inválido. Envie apenas JPG, PNG ou WEBP.',
        )

    data = await file.read()

    if len(data) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=400,
            detail='Imagem muito grande. O limite é 10 MB.',
        )

    if not data:
        raise HTTPException(status_code=400, detail='Arquivo vazio.')

    # 2ª barreira: validação real do conteúdo pelos magic bytes.
    # Image.verify() confirma que os bytes correspondem a uma imagem íntegra
    # e revela o formato verdadeiro, independente do que o cliente disse.
    try:
        with Image.open(io.BytesIO(data)) as img:
            detected_format = img.format
            img.verify()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail='O arquivo enviado não é uma imagem válida.',
        )

    real_content_type = PIL_FORMAT_TO_CONTENT_TYPE.get(detected_format or '')

    if real_content_type is None:
        raise HTTPException(
            status_code=400,
            detail='Formato de imagem não suportado. Use JPG, PNG ou WEBP.',
        )

    image = UploadedImage(
        filename=file.filename or 'imagem',
        content_type=real_content_type,  # usa o tipo detectado, não o do cliente
        data=data,
    )

    db.add(image)
    db.commit()
    db.refresh(image)

    image_url = str(request.url_for('get_uploaded_image', image_id=image.id))

    return UploadOut(
        id=image.id,
        url=image_url,
        filename=image.filename,
        contentType=image.content_type,
    )


@router.get('/{image_id}', name='get_uploaded_image')
def get_uploaded_image(image_id: int, db: Session = Depends(get_db)):
    image = db.get(UploadedImage, image_id)

    if not image:
        raise HTTPException(status_code=404, detail='Imagem não encontrada')

    return Response(
        content=image.data,
        media_type=image.content_type,
        headers={'Cache-Control': 'public, max-age=86400'},
    )
