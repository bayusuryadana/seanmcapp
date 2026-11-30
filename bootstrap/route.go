package bootstrap

import (
	"errors"
	"io"
	"net/http"
	"os"
	"seanmcapp/repository"
	"seanmcapp/service"
	"seanmcapp/util"

	"github.com/gin-gonic/gin"
)

func authMiddleware(walletSettings util.WalletSettings) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusOK)
			return
		}

		token := c.GetHeader("Authorization")
		if !util.JwtValidateToken(walletSettings, token) {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
			return
		}
		c.Next()
	}
}

func serveIndex(c *gin.Context) {
	content, err := os.ReadFile(util.GetFrontendPath() + "/index.html")
	if err != nil {
		c.String(http.StatusInternalServerError, "index.html not found")
		return
	}
	c.Data(http.StatusOK, "text/html; charset=utf-8", content)
}

func resolve[T any](c *gin.Context, result T, err error) {
	if err == nil {
		c.JSON(http.StatusOK, gin.H{"data": result})
		return
	}

	var ve service.ValidationError
	switch {
	case errors.As(err, &ve):
		c.JSON(http.StatusBadRequest, gin.H{"error": ve.Message})
	case errors.Is(err, repository.ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal server error"})
	}
}

func handleJSON[Req any, Res any](fn func(Req) (Res, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		var payload Req
		if err := c.ShouldBindJSON(&payload); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid JSON"})
			return
		}
		res, err := fn(payload)
		resolve(c, res, err)
	}
}

// importPreviewHandler reads an uploaded PDF (multipart field "file") into memory.
// The file is never written to disk.
func importPreviewHandler[Res any](fn func([]byte) (Res, error)) gin.HandlerFunc {
	const maxBytes = 20 << 20
	return func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBytes+1<<20)
		header, err := c.FormFile("file")
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Upload a PDF file"})
			return
		}
		if header.Size > maxBytes {
			c.JSON(http.StatusBadRequest, gin.H{"error": "PDF is too large"})
			return
		}
		f, err := header.Open()
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Upload a PDF file"})
			return
		}
		defer f.Close()
		data, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Upload a PDF file"})
			return
		}
		res, err := fn(data)
		resolve(c, res, err)
	}
}
