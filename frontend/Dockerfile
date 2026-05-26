FROM nginx:alpine

# Copia os arquivos da aplicação
COPY frontend/ /usr/share/nginx/
COPY shared/ /usr/share/nginx/shared/

# Copia a configuração personalizada do Nginx
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
