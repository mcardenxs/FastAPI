from fastapi import FastAPI, Body, Path, Query, Request, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel, Field
from typing import Optional
from user_jwt import createToken, validateToken
from fastapi.security import HTTPBearer
from bd.database import Session, engine, Base
from models.movie import Movie as ModelMovie
from fastapi.encoders import jsonable_encoder
import jwt

app = FastAPI(
    title='Aprendiendo FastAPI',
    description='Una api en los primeros pasos',
    version='0.0.1'
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

class BearerJWT(HTTPBearer):
    async def __call__(self, request: Request):
        auth = await super().__call__(request)
        try:
            data = validateToken(auth.credentials)
        except jwt.PyJWTError:
            raise HTTPException(status_code=401, detail='Token invalido o expirado')
        if data.get('email') != 'marcosmagana417@gmail.com':
            raise HTTPException(status_code=403, detail='Credenciales incorrectas')

class User(BaseModel):
    email: str
    password: str

class Movie(BaseModel):
    id: Optional[int] = None
    title: str = Field(default='Titulo de la pelicula', min_length=5, max_length=60)
    overview: str = Field(default='Descripcion de la pelicula', min_length=15, max_length=60)
    year: int = Field(default=2023)
    rating: float = Field(ge=1, le=10)
    category: str = Field(min_length=3, max_length=15, default='Accion')

@app.post('/login', tags=['authentication'])
def login(user: User):
    if user.email == 'marcosmagana417@gmail.com' and user.password == '123':
        token: str = createToken(user.model_dump())
        return JSONResponse(status_code=200, content=token)
    raise HTTPException(status_code=401, detail='Credenciales incorrectas')

@app.get("/", tags=['inicio'])
def read_root():
    return HTMLResponse('<h2>Hola mundo</h2>')

@app.get("/movies", tags=['movies'], dependencies=[Depends(BearerJWT())])
def get_movies():
    db = Session()
    try:
        data = db.query(ModelMovie).all()
        return JSONResponse(content=jsonable_encoder(data))
    finally:
        db.close()

@app.get("/movies/{id}", tags=['movies'], status_code=200, dependencies=[Depends(BearerJWT())])
def get_movie(id: int = Path(ge=1, le=100)):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        return JSONResponse(status_code=200, content=jsonable_encoder(data))
    finally:
        db.close()

@app.get('/movies/', tags=['movies'], dependencies=[Depends(BearerJWT())])
def get_movies_by_category(category: str = Query(min_length=3, max_length=15)):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.category == category).all()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        return JSONResponse(status_code=200, content=jsonable_encoder(data))
    finally:
        db.close()

@app.post('/movies', tags=['movies'], status_code=201, dependencies=[Depends(BearerJWT())])
def create_movie(movie: Movie):
    db = Session()
    try:
        newMovie = ModelMovie(**movie.model_dump(exclude={'id'}))
        db.add(newMovie)
        db.commit()
        db.refresh(newMovie)
        return JSONResponse(status_code=201, content={'message': 'Se ha cargado una nueva pelicula', 'movie': jsonable_encoder(newMovie)})
    finally:
        db.close()

@app.put('/movies/{id}', tags=['movies'], status_code=200, dependencies=[Depends(BearerJWT())])
def update_movie(id: int, movie: Movie):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'No se encontro el recurso'})
        data.title = movie.title
        data.overview = movie.overview
        data.year = movie.year
        data.rating = movie.rating
        data.category = movie.category
        db.commit()
        db.refresh(data)
        return JSONResponse(status_code=200, content={'message': 'Pelicula modificada correctamente', 'movie': jsonable_encoder(data)})
    finally:
        db.close()

@app.delete('/movies/{id}', tags=['movies'], status_code=200, dependencies=[Depends(BearerJWT())])
def delete_movie(id: int):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'No se encontro el recurso'})
        db.delete(data)
        db.commit()
        return JSONResponse(status_code=200, content={'message': 'Pelicula eliminada correctamente'})
    finally:
        db.close()
