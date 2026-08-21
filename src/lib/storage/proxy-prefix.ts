/**
 * 서버가 이미지를 대신 내려주는 라우트의 경로 접두사.
 * 드라이버와 `/api/v1/images/[...key]` 라우트가 같은 값을 봐야 해서 따로 뺐다.
 */
export const PROXY_PREFIX = "/api/v1/images/";
