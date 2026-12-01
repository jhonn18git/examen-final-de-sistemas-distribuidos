using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Data;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Xml;

namespace Bibliotecario
{
    public partial class Form1 : Form
    {
        string urlCentral = "http://localhost:3000";
        string urlKardex = "http://localhost:8086/Kardex.asmx";
        string token = "";
        string nombreEstudiante = "";
        bool matriculado = false;
        JavaScriptSerializer js = new JavaScriptSerializer();

        public Form1()
        {
            InitializeComponent();
        }

        WebClient Cliente()
        {
            WebClient wc = new WebClient();
            wc.Encoding = Encoding.UTF8;
            wc.Headers["Accept"] = "application/json";
            wc.Headers["Content-Type"] = "application/json";
            if (token != "")
            {
                wc.Headers["Authorization"] = "Bearer " + token;
            }
            return wc;
        }

        string LeerError(WebException ex)
        {
            HttpWebResponse r = ex.Response as HttpWebResponse;
            if (r == null)
            {
                return "El servidor no responde";
            }
            string cuerpo = new StreamReader(r.GetResponseStream()).ReadToEnd();
            try
            {
                Dictionary<string, object> d = js.Deserialize<Dictionary<string, object>>(cuerpo);
                return "Error " + (int)r.StatusCode + ": " + d["mensaje"];
            }
            catch
            {
                if (cuerpo.Contains("faultstring"))
                {
                    XmlDocument xml = new XmlDocument();
                    xml.LoadXml(cuerpo);
                    return "Error del Kardex: " + xml.GetElementsByTagName("faultstring")[0].InnerText;
                }
                return "Error " + (int)r.StatusCode;
            }
        }

        string Kardex(string metodo, string ru)
        {
            string sobre = "<?xml version=\"1.0\" encoding=\"utf-8\"?>"
                + "<soap:Envelope xmlns:soap=\"http://schemas.xmlsoap.org/soap/envelope/\"><soap:Body>"
                + "<" + metodo + " xmlns=\"http://tempuri.org/\"><ru>" + ru + "</ru></" + metodo + ">"
                + "</soap:Body></soap:Envelope>";
            WebClient wc = new WebClient();
            wc.Encoding = Encoding.UTF8;
            wc.Headers["Content-Type"] = "text/xml; charset=utf-8";
            wc.Headers["SOAPAction"] = "\"http://tempuri.org/" + metodo + "\"";
            string resp = wc.UploadString(urlKardex, "POST", sobre);
            XmlDocument xml = new XmlDocument();
            xml.LoadXml(resp);
            return xml.GetElementsByTagName(metodo + "Result")[0].InnerText;
        }

        Dictionary<string, object> GraphQL(string query, object variables)
        {
            string cuerpo = js.Serialize(new { query = query, variables = variables });
            string resp = Cliente().UploadString(urlCentral + "/graphql", "POST", cuerpo);
            Dictionary<string, object> json = js.Deserialize<Dictionary<string, object>>(resp);
            if (json.ContainsKey("errors"))
            {
                Dictionary<string, object> error = (Dictionary<string, object>)((ArrayList)json["errors"])[0];
                throw new Exception(error["message"].ToString());
            }
            return (Dictionary<string, object>)json["data"];
        }

        private void btnLogin_Click(object sender, EventArgs e)
        {
            try
            {
                token = "";
                string cuerpo = js.Serialize(new { usuario = txtUsuario.Text, password = txtPassword.Text });
                string resp = Cliente().UploadString(urlCentral + "/api/login", "POST", cuerpo);
                Dictionary<string, object> datos = js.Deserialize<Dictionary<string, object>>(resp);
                token = datos["token"].ToString();
                lblBibliotecario.Text = "Bibliotecario: " + datos["nombre"];
                lblBibliotecario.ForeColor = Color.Green;
            }
            catch (WebException ex)
            {
                MessageBox.Show(LeerError(ex));
            }
        }

        private void btnVerificar_Click(object sender, EventArgs e)
        {
            matriculado = false;
            nombreEstudiante = "";
            string ru = txtRu.Text.Trim();
            if (ru == "")
            {
                MessageBox.Show("Ingrese el RU del estudiante");
                return;
            }
            try
            {
                nombreEstudiante = Kardex("nombreEstudiante", ru);
                if (nombreEstudiante == "")
                {
                    lblEstudiante.Text = "El RU no existe en el Kardex";
                    lblEstudiante.ForeColor = Color.Red;
                    return;
                }
                matriculado = Kardex("verificarMatricula", ru) == "true";
                if (matriculado)
                {
                    lblEstudiante.Text = nombreEstudiante + " - MATRICULADO";
                    lblEstudiante.ForeColor = Color.Green;
                }
                else
                {
                    lblEstudiante.Text = nombreEstudiante + " - NO MATRICULADO";
                    lblEstudiante.ForeColor = Color.Red;
                }
            }
            catch (WebException ex)
            {
                MessageBox.Show(LeerError(ex));
            }
        }

        private void btnBuscar_Click(object sender, EventArgs e)
        {
            try
            {
                string query = "query($texto:String){ libros(texto:$texto){ titulo autor ejemplares { codigo } } }";
                Dictionary<string, object> data = GraphQL(query, new { texto = txtBuscar.Text.Trim() });
                DataTable tabla = new DataTable();
                tabla.Columns.Add("Ejemplar");
                tabla.Columns.Add("Titulo");
                tabla.Columns.Add("Autor");
                foreach (Dictionary<string, object> libro in (ArrayList)data["libros"])
                {
                    foreach (Dictionary<string, object> ej in (ArrayList)libro["ejemplares"])
                    {
                        tabla.Rows.Add(ej["codigo"], libro["titulo"], libro["autor"]);
                    }
                }
                dataGridView1.DataSource = tabla;
                if (tabla.Rows.Count == 0)
                {
                    MessageBox.Show("No hay ejemplares disponibles para esa busqueda");
                }
            }
            catch (WebException ex)
            {
                MessageBox.Show(LeerError(ex));
            }
            catch (Exception ex)
            {
                MessageBox.Show(ex.Message);
            }
        }

        private void dataGridView1_CellClick(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex >= 0)
            {
                txtEjemplar.Text = dataGridView1.Rows[e.RowIndex].Cells["Ejemplar"].Value.ToString();
            }
        }

        private void btnPrestar_Click(object sender, EventArgs e)
        {
            if (token == "")
            {
                MessageBox.Show("Primero inicie sesion");
                return;
            }
            if (!matriculado)
            {
                MessageBox.Show("Primero verifique en el Kardex que el estudiante este matriculado");
                return;
            }
            if (txtEjemplar.Text.Trim() == "")
            {
                MessageBox.Show("Seleccione un ejemplar");
                return;
            }
            try
            {
                string cuerpo = js.Serialize(new { ru = txtRu.Text.Trim(), nombre = nombreEstudiante, codigo_ejemplar = txtEjemplar.Text.Trim() });
                string resp = Cliente().UploadString(urlCentral + "/api/prestamo", "POST", cuerpo);
                Dictionary<string, object> p = js.Deserialize<Dictionary<string, object>>(resp);
                txtPrestamo.Text = p["codigo"].ToString();
                MessageBox.Show("Prestamo registrado: " + p["codigo"] + "\nEjemplar: " + p["codigo_ejemplar"] + "\nDevolver hasta: " + p["fecha_limite"]);
                btnBuscar_Click(sender, e);
            }
            catch (WebException ex)
            {
                MessageBox.Show(LeerError(ex));
            }
        }

        private void btnDevolver_Click(object sender, EventArgs e)
        {
            if (token == "")
            {
                MessageBox.Show("Primero inicie sesion");
                return;
            }
            if (txtPrestamo.Text.Trim() == "")
            {
                MessageBox.Show("Ingrese o seleccione el codigo del prestamo");
                return;
            }
            try
            {
                string resp = Cliente().UploadString(urlCentral + "/api/prestamo/" + txtPrestamo.Text.Trim(), "PUT", "{}");
                Dictionary<string, object> p = js.Deserialize<Dictionary<string, object>>(resp);
                MessageBox.Show("Prestamo " + p["codigo"] + " devuelto. El ejemplar " + p["codigo_ejemplar"] + " ya esta disponible");
                btnVerPrestamos_Click(sender, e);
            }
            catch (WebException ex)
            {
                MessageBox.Show(LeerError(ex));
            }
        }

        private void btnVerPrestamos_Click(object sender, EventArgs e)
        {
            try
            {
                string query = "query($ru:String!){ prestamos(ru:$ru){ codigo titulo codigo_ejemplar fecha_prestamo fecha_limite vencido } }";
                Dictionary<string, object> data = GraphQL(query, new { ru = txtRu.Text.Trim() });
                DataTable tabla = new DataTable();
                tabla.Columns.Add("Codigo");
                tabla.Columns.Add("Libro");
                tabla.Columns.Add("Ejemplar");
                tabla.Columns.Add("Prestado");
                tabla.Columns.Add("Limite");
                tabla.Columns.Add("Vencido");
                foreach (Dictionary<string, object> p in (ArrayList)data["prestamos"])
                {
                    tabla.Rows.Add(p["codigo"], p["titulo"], p["codigo_ejemplar"], p["fecha_prestamo"], p["fecha_limite"], (bool)p["vencido"] ? "SI" : "NO");
                }
                dataGridView2.DataSource = tabla;
                foreach (DataGridViewRow fila in dataGridView2.Rows)
                {
                    if (fila.Cells["Vencido"].Value.ToString() == "SI")
                    {
                        fila.DefaultCellStyle.BackColor = Color.LightCoral;
                    }
                }
            }
            catch (WebException ex)
            {
                MessageBox.Show(LeerError(ex));
            }
            catch (Exception ex)
            {
                MessageBox.Show(ex.Message);
            }
        }

        private void dataGridView2_CellClick(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex >= 0)
            {
                txtPrestamo.Text = dataGridView2.Rows[e.RowIndex].Cells["Codigo"].Value.ToString();
            }
        }
    }
}
